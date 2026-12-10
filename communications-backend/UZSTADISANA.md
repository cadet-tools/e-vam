# E-VAM paziņojumu uzstādīšana

E-VAM iestatījumu slēdzis atļauj paziņojumus konkrētajā ierīcē. Piegādei aizvērtā lietotnē vajadzīgas divas daļas. Apps Script pārbauda E-VAM kontu un glabā paziņojumu rindu. Node Web Push serveris paraksta un nosūta paziņojumus uz ierīci.

## 1. Izveido Apps Script projektu

1. Google Drive izveido jaunu privātu Google izklājlapu, piemēram, **E-VAM saziņa**. Nokopē ID no adreses starp `/d/` un `/edit`. Izklājlapas cilnes izveidos skripts.
2. Vietnē [script.google.com](https://script.google.com/) izveido jaunu projektu **E-VAM saziņa**. Atver `Code.gs` un ielīmē visu [Code.gs failu](Code.gs). Esošais E-VAM Apps Script turpina apkalpot pieslēgšanos, grafiku un ierakstus.
3. Atver **Project Settings → Script properties** un pievieno šīs vērtības.

| Nosaukums | Vērtība |
| --- | --- |
| `EVAM_CORE_URL` | Līdzšinējā E-VAM Apps Script `/exec` adrese no E-VAM [config.js](../config.js) lauka `url`. |
| `COMMUNICATIONS_SHEET_ID` | Jaunās privātās izklājlapas ID. |
| `PUSH_RELAY_URL` | Node servera HTTPS adrese ar `/push` beigās. Aizpildi pēc 2. sadaļas. |
| `PUSH_RELAY_SECRET` | Nejauša slepenā virkne no 2. sadaļas. |

4. Spied **Deploy → New deployment → Web app**. Izvēlies **Execute as → Me** un **Who has access → Anyone**. E-VAM sesija tiek pārbaudīta serverī katram datu pieprasījumam. Atver izvietojuma `/exec` adresi privātā pārlūka logā. Sagaidāma JSON atbilde ar `"ok":true`.
5. Kad iestatītas visas četras īpašības, Apps Script redaktorā izvēlies funkciju **installEvamPushTrigger** un vienu reizi spied **Run**. Apstiprini Google atļaujas. Sadaļā **Triggers** pārbaudi, ka `deliverDeviceNotifications` darbojas reizi minūtē. Turpmākiem skripta atjauninājumiem izmanto **Deploy → Manage deployments → Edit → New version**, lai saglabātu esošo adresi.

Ja Google Workspace konts nepiedāvā **Anyone**, organizācijas iestatījumi var ierobežot šādu tīmekļa lietotņu izvietošanu. Lai E-VAM varētu pieslēgt šo izvietojumu, nepieciešams Google administratora atļauts izvietojums ar minēto piekļuvi.

## 2. Izvieto Node Web Push serveri

Izvieto [push-relay](push-relay) kā Node tīmekļa servisu ar pastāvīgu HTTPS adresi. GitHub repozitorijā servisa saknes mape ir `communications-backend/push-relay`. Būvēšanas komanda ir `npm ci`, starta komanda ir `npm start`, veselības pārbaudes ceļš ir `/health`.

Pēc `npm ci` izveido VAPID atslēgu pāri un nejaušo kopīgo noslēpumu.

```bash
npx --no-install web-push generate-vapid-keys
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

| Servera vides mainīgais | Vērtība |
| --- | --- |
| `VAPID_SUBJECT` | `mailto:` un uzturētāja e-pasta adrese. |
| `VAPID_PUBLIC_KEY` | Ģenerētā publiskā VAPID atslēga. |
| `VAPID_PRIVATE_KEY` | Ģenerētā privātā VAPID atslēga. |
| `PUSH_RELAY_SECRET` | Ģenerētā slepenā virkne. Tāda pati kā Apps Script īpašībā. |
| `HOST` | `0.0.0.0`, ja HTTPS platforma pieslēdzas servisam no ārpuses. |
| `PORT` | Mitinātāja piešķirtais ports. Ja mitinātājs to jau iestata, lieto tā vērtību. |

Pēc palaišanas `https://<serveris>/health` jāatgriež HTTP 200. Apps Script rekvizītā `PUSH_RELAY_URL` ievadi `https://<serveris>/push`.

## 3. Pieslēdz E-VAM un pārbaudi

1. E-VAM [config.js](../config.js) ievieto jaunā Apps Script `/exec` adresi laukā `communicationsUrl` un publisko VAPID atslēgu laukā `pushPublicKey`. Kad lūdz Codex publicēt šo iestatījumu, pietiek ar šīm divām publiskajām vērtībām. Privāto VAPID atslēgu un `PUSH_RELAY_SECRET` glabā serveru iestatījumos.
2. Aktualizētajā E-VAM atver **Iestatījumi → Ierīces paziņojumi → Atļaut paziņojumus ierīcē** un apstiprini sistēmas atļauju. iPhone un iPad ierīcēs izmanto iOS/iPadOS 16.4 vai jaunāku versiju un atver E-VAM no sākuma ekrāna ikonas.
3. Spied **Nosūtīt testa paziņojumu**. Kad ziņa ir rindā, aizver E-VAM, saglabājot aktīvu pieslēgumu kontam. Ja serveris un trigeris darbojas, nākamajā ciklā jāparādās paziņojumam **E-VAM Web Push darbojas**. Ja tas nepienāk, pārbaudi Apps Script sadaļu **Executions**, Node servisa žurnālu un ierīces paziņojumu atļauju.
