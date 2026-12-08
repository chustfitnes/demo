# HB CRM — Premium darajaga olib chiqish senariysi

> Maqsad: ilova Linear, Stripe Dashboard, Apple POS kabi premium mahsulotlar darajasida
> ishlashi va ko'rinishi: **tez, ishonchli, xatoni kechiradigan, chiroyli**.
> Sana: 2026-12-08

---

## 0. Bajarildi (ushbu bosqich)

| # | Muammo | Ta'siri | Yechim |
|---|--------|---------|--------|
| 1 | `main.jsx` da `touchend` 300 ms ichida `preventDefault` qilinardi | Telefonda **"+" tugmasini tez 2 marta bosganda faqat 1 marta ishlardi**, PIN raqamlari, savat miqdori "yutilardi" | Kod olib tashlandi, double-tap zoom CSS `touch-action: manipulation` orqali o'chirildi |
| 2 | Global `* { transition: 250ms }` qoidasi CSS layer'dan tashqarida edi | Tailwind v4 da **barcha** `duration-75`, `transition-all` klasslarini bosib ketardi — har bir tugma 250 ms "sust" | `@layer base` ga ko'chirildi, faqat ranglar, 160 ms |
| 3 | `@import "tailwindcss"` fayl boshida emas edi | CSS standartiga zid | Birinchi qatorga ko'chirildi |
| 4 | React Query v5 da `mutation.isLoading` mavjud emas (`isPending` bo'lishi kerak) | **Saqlash / Tasdiqlash / Bazani tozalash tugmalari bloklanmasdi → ikki marta yuborish** (mijoz, buyurtma, sozlamalar, Telegram ruxsati) | 4 faylda (11 joy) `isPending` ga almashtirildi |
| 5 | `button.bg-subtle` majburan surface rangga bo'yalardi | Tanlangan tab/chip ajralmay qolardi | Qoida olib tashlandi |
| 6 | Hover "ko'tarilish" effekti telefonda qotib qolardi, disabled tugma ham ko'tarilardi | Arzon ko'rinish, chalkashlik | `@media (hover:hover)` + `:not(:disabled)`; disabled uchun yagona uslub |
| 7 | Fokus halqasi yo'q edi | Klaviatura bilan ishlab bo'lmasdi | `:focus-visible` halqa |
| 8 | 56 ta faqat-ikonali tugmada nom yo'q edi | Ekran o'quvchi, tooltip yo'q | `aria-label` + `title` qo'shildi |
| 9 | `window.confirm / alert / prompt` (5 joy) | Brauzerning xunuk oynasi, PWA da g'alati ko'rinadi; to'lov usuli **qo'lda yozib** kiritilardi | Yangi `confirmDialog / alertDialog / choiceDialog` (Promise API, Esc/Enter, navbat, mobil bottom-sheet) |
| 10 | `ConfirmModal` — Esc yo'q, fokus yo'q, ikki marta bosish mumkin | Tasodifiy ikki marta o'chirish | Esc/Enter, autofocus, async `onConfirm` paytida spinner va blok |
| 11 | `animate-in`, `fade-in`, `zoom-in-*`, `slide-in-from-*`, `animate-shake` — 10+ faylda ishlatilgan, lekin **hech qayerda aniqlanmagan** | Modal/bannerlar animatsiyasiz "sakrardi", noto'g'ri PIN da silkinish yo'q edi | Tailwind v4 `@utility` orqali yaratildi |
| 12 | `CheckViewModal` va `EmployeesPage` da hook'lar `return` dan keyin | "Rendered more hooks" bilan sahifa yiqilishi mumkin | O'ram-komponentga ajratildi |
| 13 | Chek oynasi 4 soniyada **tugma bosilayotganda ham** yopilardi | Chop etish / Telegramga yuborish uzilib qolardi | Chekka tegilsa avto-yopish to'xtaydi + countdown chizig'i |
| 14 | Kompyuterda PIN ni klaviaturadan terib bo'lmasdi | Kassir sichqoncha bilan bosishga majbur | 0-9, Backspace, Esc qo'llab-quvvatlanadi |
| 15 | `font-bold` (71 joy) ishlatilgan, lekin 700 shrift yuklanmagan | Brauzer "soxta qalin" chizardi (xira) | 700 vazn yuklanadi, 2 so'rov 1 ga birlashtirildi |
| 16 | Loader ranglari tokenlardan farq qilardi, `lang="en"` | Yuklanishda rang "yalt" etardi | Tokenlar bilan bir xil, `lang="uz"`, light/dark `theme-color` |
| 17 | Toast'lar tekis, soyasiz | Arzon ko'rinish | 14px radius, yumshoq soya |
| 18 | `prefers-reduced-motion` hurmat qilinmasdi | Accessibility | Qo'shildi |

---

## 1. Asosiy foydalanuvchi senariylari (user journeys)

Har bir senariy uchun **"premium" mezoni** — foydalanuvchi nima his qilishi kerak.

### S1. Kassir: tezkor savdo (eng muhim oqim)
1. PIN bilan kiradi (1 soniya ichida) → mahsulotlar sahifasi.
2. Qidiruv / shtrix-kod → mahsulotni savatga qo'shadi.
3. Savatda miqdorni o'zgartiradi, mijozni tanlaydi, to'lov usulini tanlaydi.
4. "Tasdiqlash" → chek → keyingi mijoz.

**Premium mezonlari**
- Har bir bosish < 100 ms da vizual javob (press-scale, haptic).
- Tasdiqlash tugmasi bosilgan zahoti bloklanadi va spinner chiqadi (ikki marta sotuv **imkonsiz**).
- Xato bo'lsa — savat **saqlanib qoladi**, aniq sabab ko'rsatiladi, "Qayta urinish" tugmasi.
- Klaviatura: `/` — qidiruv, `Enter` — qo'shish, `Ctrl+Enter` — tasdiqlash, `Esc` — yopish.
- Muvaffaqiyatdan so'ng: yengil "success" haptic + ovoz + chek avtomatik.

### S2. Qaytarish (QuickReturn)
- Buyurtma raqami yoki mijoz bo'yicha topish → mahsulot tanlash → sabab → tasdiqlash.
- **Mezon:** qaytariladigan summa doim ko'rinib turadi; tasdiqlash oynasida "nima bo'ladi" aniq yoziladi (ombor +N, mijoz balansi +X).

### S3. Qarz to'lovi
- Qarzdor → to'lov qabul qilish → summa (tezkor tugmalar: "To'liq", 50%, oxirgi to'lov) → usul.
- **Mezon:** to'lovdan so'ng qolgan qarz animatsiya bilan kamayadi; noto'g'ri to'lovni 10 soniya ichida "Bekor qilish" (undo toast).

### S4. Admin: kunlik nazorat
- Dashboard → bugungi savdo, kam qolgan mahsulotlar, qarzlar → hisobotlar → eksport.
- **Mezon:** skeleton yuklanish (bo'sh ekran yo'q), raqamlar `tabular-nums`, grafiklar silliq paydo bo'ladi.

### S5. Ombor / ko'chirish
- Ko'chirish savatiga qo'shish → qabul qiluvchi ombor → yuborish → qabul qilish.
- **Mezon:** holatlar (yuborildi / yo'lda / qabul qilindi) rangli badge bilan; push xabarnoma.

---

## 2. Tugmalar standarti (Design System)

Hozir 254 ta tugma har xil qo'lda yozilgan klasslar bilan. Keyingi qadam — **yagona `<Button>` komponenti**.

```jsx
<Button variant="primary" size="md" loading={mutation.isPending} icon={Check}>
  Tasdiqlash
</Button>
```

| Variant | Qo'llanishi | Ko'rinishi |
|---------|-------------|------------|
| `primary` | Sahifadagi bitta asosiy harakat | Accent fon, glassy gradient, soya |
| `secondary` | Ikkinchi darajali | Surface fon + chegara |
| `ghost` | Toolbar, ikonkalar | Fonsiz, hover'da subtle |
| `danger` | O'chirish, bekor qilish | Qizil, faqat tasdiqlash oynasida to'liq qizil |
| `link` | Matnli havola | Accent rang, underline hover |

| O'lcham | Balandlik | Qo'llanishi |
|---------|-----------|-------------|
| `sm` | 32 px | Jadval ichida |
| `md` | 40 px | Standart |
| `lg` | 48 px | Mobil asosiy harakat, kassa |
| `icon` | 40×40 (mobil ≥ 44×44) | Faqat ikonka — `aria-label` **majburiy** |

**Holatlar (har bir tugmada bo'lishi shart):** default · hover (faqat sichqoncha) · active (scale .97) · focus-visible (halqa) · disabled (50%, kursor) · loading (spinner, matn saqlanadi, kenglik o'zgarmaydi).

**Qoidalar**
1. Server'ga so'rov yuboradigan har bir tugma `loading` holatiga ega.
2. Qaytarib bo'lmaydigan harakat → `confirmDialog({ isDanger: true })`.
3. Bir ekranda faqat **bitta** `primary`.
4. Mobil: asosiy harakat pastda, barmoq yetadigan zonada, `pb-safe`.

---

## 3. Yo'l xaritasi (keyingi bosqichlar)

### Bosqich 1 — Ishonchlilik (1 hafta)
- [x] `<Button>` komponenti yaratildi (`frontend/src/components/ui/Button.jsx`) va joriy qilindi: savat, buyurtma/mijoz/to'lov/smena/ombor/xodim modallari, Qarzlar, Tezkor qaytarish, sahifa sarlavhalaridagi "Yangi ..." tugmalari.
- [ ] Qolgan ~200 ta oddiy `<button>` ni bosqichma-bosqich `<Button>` ga o'tkazish (jadval amallari, filtrlar, sozlamalar).
- [x] Hook tartibi xatolari (`rules-of-hooks`) butun loyihada 0 ga tushirildi: AuditLog, Settings, OnboardingTour (logout paytida yiqilish xavfi).
- [ ] Barcha mutatsiyalar uchun idempotency kaliti (backend'da `middleware/idempotency.js` bor — frontend har so'rovga `Idempotency-Key` yuborsin).
- [ ] O'chirishlarda **Undo toast** (5–10 s) — confirm o'rniga, xavfsizroq va tezroq.
- [ ] Offline navbat: internet uzilsa buyurtma lokal saqlanadi va qayta ulanganda yuboriladi (PWA allaqachon bor).
- [ ] Qolgan ESLint xatolarini tozalash (~187 ta: ishlatilmagan importlar, effect ichida setState).

### Bosqich 2 — Tezlik hissi (1 hafta)
- [ ] Optimistic update: savatga qo'shish, miqdor, holat o'zgarishi — server javobini kutmasdan.
- [ ] Skeleton'lar barcha ro'yxat sahifalarida (hozir ba'zilarida spinner).
- [ ] Route prefetch: Sidebar havolasiga hover bo'lganda sahifa chunk'i oldindan yuklanadi.
- [ ] Rasm: `loading="lazy"`, `decoding="async"`, o'lcham belgilangan (layout sakramasin).
- [ ] Bundle: precache 3.9 MB — jspdf/html2canvas/recharts ni faqat kerak bo'lganda yuklash.

### Bosqich 3 — Premium his (1–2 hafta)
- [ ] Command palette (`Ctrl+K`): mahsulot, mijoz, buyurtma, sahifa bo'yicha global qidiruv.
- [ ] Klaviatura yorliqlari kassa uchun (yuqoridagi S1) + `?` bosilganda yorliqlar ro'yxati.
- [ ] Bo'sh holatlar (empty states): illyustratsiya + aniq keyingi harakat tugmasi.
- [ ] Mikro-animatsiyalar: raqam o'zgarganda count-up, savatga "uchib tushish", muvaffaqiyat belgisi.
- [ ] Sahifa o'tishlari: View Transitions API (qo'llab-quvvatlanadigan brauzerlarda).
- [ ] Mobil: bottom-sheet modal'lar (swipe-down bilan yopish), pull-to-refresh hamma ro'yxatlarda.

### Bosqich 4 — Sifat nazorati (doimiy)
- [ ] Playwright e2e: S1–S5 senariylari avtomatik test.
- [ ] Lighthouse: Performance ≥ 90, Accessibility ≥ 95.
- [ ] Haqiqiy qurilmalarda test: arzon Android (Chrome), iPhone (Safari PWA), planshet kassa.

---

## 4. Qabul mezonlari (Definition of Done)

Har bir yangi ekran/tugma quyidagilardan o'tishi kerak:

- [ ] Light va dark rejimda to'g'ri ko'rinadi
- [ ] 360 px telefon va 1440 px monitorda buzilmaydi
- [ ] Tugmalar: loading, disabled, focus-visible holatlari bor
- [ ] Faqat-ikonali tugmada `aria-label` bor
- [ ] Ikki marta bosish ikki marta so'rov yubormaydi
- [ ] Xato bo'lsa foydalanuvchi **nima bo'lganini va nima qilishini** biladi
- [ ] Brauzerning `alert/confirm/prompt` ishlatilmagan
- [ ] Klaviatura bilan (Tab, Enter, Esc) to'liq boshqariladi
