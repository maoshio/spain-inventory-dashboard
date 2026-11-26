# Waiting-time calendar and calculation

Verified 2026-11-26. Applies to inventory still present in each uploaded Excel; it is not completed OTD performance.

## Counting
- Start: 起票时间. Ticket date itself is day 0; count eligible weekdays after it up to and including the chosen snapshot date.
- Date cells and timestamps are interpreted as calendar dates (no hourly SLA). Default cutoff uses Europe/Madrid and can be changed in the upload page. Existing inbound ageing remains calendar days.
- Weekends are excluded once. Official holidays falling on weekends are not subtracted again; officially moved holidays are explicitly listed.
- Calendar coverage: 2026 and 2027 only. Earlier/later years and unmapped warehouses are reported as unconfirmed and excluded from OTD shares/average. Other inventory charts retain those vehicles.
- Denominator: unique current VINs with valid non-future ticket dates and complete calendar coverage. Missing, invalid and calendar-unconfirmed counts are explicit. Duplicate VIN uses last row. Deletions fully remove vehicles on next upload.
- Daily buckets 0..10, >10 sum to valid population. Cumulative buckets <=0..<=10, All overlap and must not be added.
- Backend persists the additional `data.otd` aggregate using the existing authenticated endpoint. No VINs or order numbers leave the browser.

## Warehouse mapping
- Barcelona_Depot_PDI(in)_PASS / Barcelona PDI / Barcelona Compound and ES-sales and marketing: Barcelona municipality, Catalunya.
- Motril_Depot_ARRIVAL / Motril Arrival / Motril Compound: Motril, Andalucía.
- Salinas_Depot_PDI(in)_PASS / Salinas PDI / Salinas Compound: Estación de Salinas, Archidona, Málaga, Andalucía. Based on the previously supplied Salinas compound address in Málaga and municipality references. This is not Salinas in Alicante.
- New warehouse names require explicit calendar mapping. No generic national-only fallback.

## Official sources
- Spain 2026 national/region calendar: https://www.boe.es/buscar/doc.php?id=BOE-A-2025-21667
- Barcelona all holidays 2026: https://guia.barcelona.cat/ca/detall/festes-estatals-i-autonomiques-a-catalunya-i-locals-a-barcelona-al-2025_99400735671.html (the page title/content identifies 2026 despite its legacy URL).
- Catalunya 2027: https://treball.gencat.cat/ca/ambits/relacions_laborals/ci/calendari_laboral/calendari-festes-2027
- Barcelona local holidays 2027: https://w123.bcn.cat/APPS/egaseta/cercaAvancada.do?publicacionsId=35009&reqCode=downloadFile
- Andalucía 2027: https://www.juntadeandalucia.es/boja/2026/84/1
- Andalucía local holidays 2026: https://www.juntadeandalucia.es/boja/2025/197/28 (Motril May 4/June 24; Archidona May 15/August 18).
- Andalucía local holidays 2027: https://www.juntadeandalucia.es/boja/2026/210/25 (Motril May 3/June 24; Archidona May 15/August 18).

Review calendar amendments and add the following year before calendar coverage expires. The app never silently treats unverified years as holiday-free.

## Pasajes and Compound-name fix (2026-11-26)
- Exact Compound aliases are supported, ignoring case and repeated spaces.
- Pasajes Compound: Euskadi + Gipuzkoa July 31. Port-local municipality still requires confirmation. Evaluate calendars for Lezo, Errenteria, Donostia and the four Pasaia districts; return a duration only when every candidate gives the same answer. Otherwise keep the calendar warning. Never subtract every candidate local holiday as if all applied.
- The current November 12–26 ticket ranges have no candidate-local difference, so all 268 dated Pasajes vehicles can be included without guessing a municipality.
- Euskadi 2026: https://www.euskadi.eus/contenidos/informacion/5907/es_2296/Calendario-laboral-2026.pdf
- Euskadi 2027: https://www.euskadi.eus/contenidos/informacion/5907/es_2296/Calendario-laboral-2027.pdf
- Gipuzkoa local 2026: https://www.euskadi.eus/contenidos/informacion/5907/es_2296/Calendario-Laboral-2026-de-Gipuzkoa.pdf
- Gipuzkoa local 2027: https://www.euskadi.eus/contenidos/informacion/5907/es_2296/BOG-187.pdf

## Model labels
Canonical groups: Deepal S05 PHEV, Deepal S05 BEV, Deepal S07 PHEV, Deepal S07 BEV, NEVO Q05 BEV. EV and BEV inputs are both displayed as BEV.
Recognize explicit series and powertrain, BEV/EV synonyms, case/spacing variants and Chinese pure-electric / plug-in / range-extender labels. Legacy Q05 alone matches the supplied original workbook group. Never infer a missing S05/S07 powertrain. Conflicting or new model strings remain as separate original labels and produce an administrator warning. Group totals, sales allocation and dispatch totals are recomputed per current unique VIN.
