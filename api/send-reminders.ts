import webpush from 'web-push';
import { createClient } from '@supabase/supabase-js';

async function pushToPatient(supabase: any, patientId: string, payload: any) {
  const { data: subs } = await supabase.from('push_subscriptions').select('*').eq('patient_id', patientId);
  let sent = 0, failed = 0;
  for (const sub of subs || []) {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify(payload)
      );
      sent++;
    } catch (err: any) {
      failed++;
      if (err.statusCode === 410 || err.statusCode === 404) {
        await supabase.from('push_subscriptions').delete().eq('id', sub.id);
      }
    }
  }
  return { sent, failed, hadSubs: (subs || []).length > 0 };
}

export default async function handler(req: any, res: any) {
  // Vercel sends Authorization: Bearer $CRON_SECRET on scheduled runs.
  const expected = `Bearer ${process.env.CRON_SECRET}`;
  if (!process.env.CRON_SECRET || req.headers['authorization'] !== expected) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  try {
    const supabaseUrl = process.env.SUPABASE_URL || 'https://edlkuctthlutcelyukoh.supabase.co';
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const vapidPublic = process.env.VAPID_PUBLIC_KEY;
    const vapidPrivate = process.env.VAPID_PRIVATE_KEY;
    if (!serviceKey || !vapidPublic || !vapidPrivate) {
      res.status(500).json({ error: 'Server not configured — missing env vars' });
      return;
    }

    webpush.setVapidDetails('mailto:info@lineaaligners.com', vapidPublic, vapidPrivate);
    const supabase = createClient(supabaseUrl, serviceKey);

    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

    let sent = 0, failed = 0, skipped = 0, alignerDue = 0, apptDue = 0;

    // 1) Aligner change due today / tomorrow
    const kind = String((req.query && req.query.kind) || '');
    if (kind === 'retainer') {
      const { data: all, error: rErr } = await supabase.from('patients').select('id, first_name, current_aligner, total_aligners');
      if (rErr) throw rErr;
      let rDue = 0;
      for (const p of all || []) {
        if (!p.total_aligners || (p.current_aligner || 0) < p.total_aligners) continue;
        rDue++;
        const r2 = await pushToPatient(supabase, p.id, { title: 'Linea Aligners', body: `Good night ${p.first_name}! Don't forget your retainer tonight 🌙`, url: '/portal/' });
        sent += r2.sent; failed += r2.failed; if (!r2.hadSubs) skipped++;
      }
      res.status(200).json({ ok: true, kind, retainerDue: rDue, sent, failed, skipped });
      return;
    }

    const { data: duePatients, error: dueErr } = await supabase
      .from('patients')
      .select('id, first_name, next_change_date, current_aligner, total_aligners')
      .in('next_change_date', [today, tomorrow])
      .eq('status', 'active');
    if (dueErr) throw dueErr;

    for (const p of duePatients || []) {
      if (p.total_aligners && (p.current_aligner || 0) >= p.total_aligners) continue;
      alignerDue++;
      const isToday = p.next_change_date === today;
      const body = isToday
        ? `Hi ${p.first_name}! Today's the day to change to your next aligner. 🦷`
        : `Hi ${p.first_name}! Tomorrow it's time to change your aligner — get ready.`;
      const r = await pushToPatient(supabase, p.id, { title: 'Linea Aligners', body, url: '/portal/' });
      sent += r.sent; failed += r.failed; if (!r.hadSubs) skipped++;
    }

    // 2) Appointments happening tomorrow
    const start = new Date(); start.setUTCHours(0, 0, 0, 0); start.setUTCDate(start.getUTCDate() + 1);
    const end = new Date(start); end.setUTCDate(end.getUTCDate() + 1);
    const { data: appts, error: apptErr } = await supabase
      .from('appointments')
      .select('patient_id, appointment_date')
      .eq('status', 'scheduled')
      .gte('appointment_date', start.toISOString())
      .lt('appointment_date', end.toISOString());
    if (apptErr) throw apptErr;

    const ids = [...new Set((appts || []).map((a: any) => a.patient_id))];
    const names: Record<string, string> = {};
    if (ids.length) {
      const { data: pts } = await supabase.from('patients').select('id, first_name').in('id', ids);
      for (const p of pts || []) names[p.id] = p.first_name;
    }
    for (const a of appts || []) {
      apptDue++;
      const time = new Date(a.appointment_date).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Belgrade' });
      const body = `Hi ${names[a.patient_id] || ''}! Reminder: you have an appointment tomorrow at ${time}.`.replace('Hi !', 'Hi!');
      const r = await pushToPatient(supabase, a.patient_id, { title: 'Linea Aligners', body, url: '/portal/' });
      sent += r.sent; failed += r.failed; if (!r.hadSubs) skipped++;
    }

    // 3) Daily digest to the admin's own devices: who needs a WhatsApp message today
    let adminSent = 0;
    try {
      const { data: pts } = await supabase.from('patients').select('next_change_date, last_active_at, current_aligner, total_aligners, status, clinic');
      const own = (pts || []).filter((p: any) => !p.clinic || p.clinic === 'Medident');
      const now = Date.now();
      const changeToday = own.filter((p: any) => p.next_change_date === today && p.status === 'active').length;
      const changeTomorrow = own.filter((p: any) => p.next_change_date === tomorrow && p.status === 'active').length;
      const inactive = own.filter((p: any) => p.status === 'active' && (!p.last_active_at || now - new Date(p.last_active_at).getTime() > 5 * 86400000)).length;
      const { count: newLeads } = await supabase.from('leads').select('id', { count: 'exact', head: true }).eq('status', 'new');
      const parts: string[] = [];
      if (changeToday) parts.push(`${changeToday} ndërrojnë maskerinën sot`);
      if (changeTomorrow) parts.push(`${changeTomorrow} nesër`);
      if (inactive) parts.push(`${inactive} s'kanë hyrë 5+ ditë`);
      if (newLeads) parts.push(`${newLeads} leads të reja`);
      if (parts.length) {
        const { data: subs } = await supabase.from('admin_push_subs').select('*');
        for (const sub of subs || []) {
          try {
            await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
              JSON.stringify({ title: 'Linea · Mesazhet e sotme', body: parts.join(' · ') + ' — hap Kujdesin për t\'i dërguar.', url: '/admin/?tab=care' }));
            adminSent++;
          } catch (err: any) {
            if (err.statusCode === 410 || err.statusCode === 404) await supabase.from('admin_push_subs').delete().eq('id', sub.id);
          }
        }
      }
    } catch (e) { console.error('admin digest error', e); }

    res.status(200).json({ ok: true, alignerDue, apptDue, sent, failed, skipped, adminSent });
  } catch (err: any) {
    console.error('send-reminders error:', err);
    res.status(500).json({ error: err.message });
  }
}
