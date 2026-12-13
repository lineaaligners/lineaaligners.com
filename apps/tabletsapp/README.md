# Linea Menager (tabletsapp.lineaaligners.com)

Static app (`index.html` + `app.js`). Vercel project `tabletsapp`, Root Directory `apps/tabletsapp`.
`build.sh` copies the files to `public/` and writes `config.js` from the env vars `SB_URL` and `SB_KEY`
(the Supabase publishable key). Keys are not stored in this repo.

## Data
Supabase table `tablets_docs` (JSON documents), reached through password-checked RPCs:
`tablets_check`, `tablets_list`, `tablets_get`, `tablets_set`, `tablets_delete`,
`tablets_batch` (several writes in one transaction), `tablets_next` (atomic invoice number).

Collections:
- `produktet`: products
- `klientet`: customers
- `shitjet`: sales/invoices. `items[]` is a snapshot: name, SKU, qty, net unit price, discount, VAT %, unit cost
- `pagesat`: payment ledger
- `levizjet`: stock ledger. Each `hyrje` is a batch; batches are allocated FEFO, then FIFO
- `shpenzimet`: expenses; `stoku/config`; `stoku/banka`; `cilesimet/kompania`; `counters/fatura`; `log`

## Rules
- Prices are entered including VAT and stored net with 4 decimals. Line net is rounded to cents; VAT is computed per line.
- Sales from v1 with `pagese: "paguar"` and no payment documents count as fully paid.
- Business dates use Kosovo time (Europe/Pristina, which falls back to Europe/Belgrade).

## Tests
`SB_URL=https://x.supabase.co SB_KEY=test sh build.sh && python3 test_app.py`
(Playwright with mocked RPC; does not touch production.)

Backup of the data before v2: Supabase table `tablets_docs_backup_20261213`.
