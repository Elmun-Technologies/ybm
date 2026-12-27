# Yoshlar Biznes Maktabi: ariza landingi

Sayt: https://elmun-technologies.github.io/ybm/

- `index.html`, `img/`: saytning o‘zi. Server kerak emas.
- `google-apps-script.gs`: arizani tekshiradi, Google jadvalga yozadi va Telegram guruhga yuboradi.

## Arizalarni Telegramga ulash

1. Botni (yangi yoki mavjud) menejerlar guruhiga qo‘shing va guruhga `/start` deb yozing.
2. Yangi Google Sheet oching: **Extensions → Apps Script**. Ichidagini o‘chirib, `google-apps-script.gs` matnini joylang va saqlang.
3. **Project Settings → Script properties**: `TG_TOKEN` nomi bilan bot tokenini qo‘shing.
4. Tepadagi ro‘yxatdan `guruhniTop` ni tanlab **Run** bosing. Google ruxsat so‘raydi, tasdiqlang.
5. `sinov` ni **Run** qiling. Guruhga va jadvalga sinov arizasi tushadi.
6. **Deploy → New deployment → Web app**. Execute as: **Me**, Who has access: **Anyone**. Chiqqan `/exec` havolani `index.html` dagi `CFG.endpoint` ga yozing.

Guruhda alohida mavzu kerak bo‘lsa, `mavzuOch` ni Run qiling.

Skriptni keyin o‘zgartirsangiz: **Deploy → Manage deployments → Edit → New version**. Havola o‘zgarmaydi.

> Bot tokeni va boshqa kalitlarni bu repoga yozmang, repo ochiq. Ular faqat Script properties'da turadi.

## Sozlamalar (`index.html`, `CFG`)

| Nomi | Nima |
|---|---|
| `endpoint` | Google Script havolasi. Bo‘sh bo‘lsa, sayt sinov rejimida ishlaydi va tepada shu haqda yozuv turadi |
| `phones` | Rahmat sahifasidagi telefon raqamlari |
| `pixel` | Meta piksel raqami |
| `minAge`, `maxAge` | Yosh chegarasi. O‘zgarsa, skriptdagi `MIN_AGE`, `MAX_AGE` ham o‘zgarsin |

## Lid darajasi

Skript har arizaga daraja qo‘yadi: **A** (5+ xodim, 50 mln+ aylanma), **B** (2+ xodim, 30 mln+), **C** (qolganlar). Bu arizani to‘xtatmaydi, faqat kimga birinchi qo‘ng‘iroq qilishni ko‘rsatadi.

## Sinash

Ishlayotgan saytda formani sinash: manzil oxiriga `?test=1` qo‘shing. Ariza “Sinov” belgisi bilan keladi.

## Reklama havolasi

```
https://elmun-technologies.github.io/ybm/?utm_source=facebook&utm_campaign={{campaign.name}}&utm_content={{ad.name}}
```
