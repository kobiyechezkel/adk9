# Cardcom: מדריך למפתח

מה צריך לדעת כדי לחבר את אתר הקורסים של אלפא דוג לסליקה של Cardcom: מה הממשק נותן, מה אסור לעשות, ואיך בודקים אותו ב־Postman.

**מקורות:**
- מאגר הידע של Cardcom, נקרא ב־28.12.2026: מאמרים 503, 477, 505, 506, 510, 453 ו־629, בכתובת `https://kb.cardcom.solutions/apijosn/he/articles/<מספר>/`.
- תיעוד ה־Swagger: https://secure.cardcom.solutions/Api/v11/Docs. צריך לפתוח אותו בדפדפן.

הכללים הטכניים לסוכן נמצאים בסקיל `.claude/skills/cardcom/SKILL.md`.

---

## 1. איך זה עובד, בקצרה

1. **הקונה לוחץ "לרכישה".** השרת יוצר הזמנה במצב "ממתינה", במחיר שנקבע בשרת.
2. **השרת מבקש מ־Cardcom דף תשלום** (`LowProfile/Create`) ומקבל בחזרה קישור.
3. **הקונה משלם בדף של Cardcom.** פרטי האשראי לא עוברים דרכנו בשום שלב.
4. **Cardcom שולחת לשרת שלנו הודעה (webhook)** שהתשלום הסתיים.
5. **השרת מאמת את התשלום מול Cardcom** (`LowProfile/GetLpResult`). אם הכול תקין, הוא פותח לקונה את הקורס.
6. **Cardcom שולחת לקונה חשבונית וקבלה במייל.** המסמך נוצר יחד עם החיוב.

כשהחיבור יעבוד, הגישה תיפתח אוטומטית. "פתיחת קורס לתלמיד" ב־`/admin/students` תישאר רק למקרים חריגים: מתנה, תשלום שהגיע בדרך אחרת, או תקלה.

---

## 2. מה אפשר לעשות

| פעולה | כתובת (POST, JSON) | צריך סיסמה? |
|---|---|---|
| יצירת דף תשלום | `https://secure.cardcom.solutions/api/v11/LowProfile/Create` | לא: מספר מסוף ו־ApiName |
| קבלת תוצאת התשלום | `.../api/v11/LowProfile/GetLpResult` | לא: מספר מסוף, ApiName ו־LowProfileId |
| ביטול או זיכוי של עסקה | `.../api/v11/Transactions/RefundByTransactionId` | כן: ApiPassword |
| ביטול מסמך עם העסקה שלו | `.../api/v11/Documents/CancelDoc` | כן |
| הפקת מסמך לעסקה קיימת | `.../api/v11/Documents/CreateDocument` | כן |

**מה הממשק מאפשר:**
- תשלום רגיל, תשלומים (ממוצע של 3 לפחות), Bit, PayPal, Apple Pay ו־Google Pay, לפי מה שפתוח במסוף.
- חשבונית מס/קבלה שנוצרת יחד עם החיוב ונשלחת לקונה במייל.
- **ביטול מלא** של עסקה, עד מועד ההפקדה, או **זיכוי חלקי**. מדיניות הביטול של הקורס: 14 יום אם הקורס לא נפתח, פחות 5%, כלומר זיכוי חלקי של 95%.
- **עיצוב דף התשלום** בלוח הבקרה של Cardcom: הגדרות, אחר כך 4 ואחר כך 5, בעורך עם תצוגה מקדימה. העיצוב דורש אישור של Cardcom במייל.
- **טוקן (כרטיס שמור)** לחיובים חוזרים. זה רלוונטי רק אם יהיו מנויים (ספרינט 9). לקורסים לא צריך.

---

## 3. מה אסור בשום מקרה

1. **אסור לפתוח גישה לפי דף ההצלחה.** Cardcom כותבים במפורש: "אין להסתמך על דף הצלחה". הקונה יכול לסגור את החלון לפני שהדף נטען, וכל אחד יכול להקליד את הכתובת שלו ידנית. דף ההצלחה רק **מציג** את מה שכבר כתוב אצלנו במסד הנתונים.
2. **אסור לסמוך על תוכן ה־webhook.** לפי Cardcom, אחרי ההודעה "חובה ... לפנות אל שרתי קארדקום ייזום לבדיקת הנתונים". רק התוצאה של `GetLpResult` קובעת. לפני שפותחים גישה בודקים:
   - `ResponseCode` הוא 0, גם ברמה העליונה וגם ב־`TranzactionInfo`;
   - הסכום והמטבע (ILS) תואמים להזמנה;
   - מספר ההזמנה (`ReturnValue`) ו־`LowProfileId` תואמים להזמנה;
   - מספר העסקה עוד לא טופל.
3. **אסור שהדפדפן יקבע את המחיר.** הסכום נלקח מהמחיר של הקורס במסד הנתונים, באגורות, ומומר לשקלים עם בדיוק 2 ספרות אחרי הנקודה.
4. **אסור לשמור או לרשום בלוג פרטי כרטיס** (מספר מלא, CVV) **ואת ה־ApiPassword.** הסיסמה נשמרת רק במשתני הסביבה ב־Netlify ובקובץ `.env.local`, אף פעם עם הקידומת `NEXT_PUBLIC_`, ואף פעם לא נשלחת בוואטסאפ או במייל.
5. **אסור להשתמש במפתחות של המסוף האמיתי לבדיקות.** אין "מצב בדיקה" במסוף אמיתי: כל קריאה עליו מחייבת כסף אמיתי. בודקים רק על חברת הבדיקות.
6. **אסור להשתמש ב־`localhost`** כ־WebHookUrl או ככתובת חזרה. Cardcom לא מגיעה אליה. משתמשים ב־Deploy Preview או במנהרה זמנית.
7. **אסור להחזיר ל־webhook משהו שאינו HTTP 200** על הודעה שכבר טופלה. אחרת Cardcom תשלח אותה שוב 7 פעמים: אחרי 1, 2, 2, 16 ו־60 דקות, ואחר כך פעמיים בהפרש של 12 שעות. הודעה כפולה צריכה להיענות ב־200 ולא לשנות כלום.
8. **אסור לזכות פעמיים את אותו החזר.** בדיקה "האם כבר היה זיכוי" לא מספיקה, כי שתי בקשות במקביל יעברו אותה. לפני הפנייה ל־Cardcom רושמים את הזיכוי במסד הנתונים במצב "בטיפול", עם מפתח ייחודי לפעולת הזיכוי, ורק מי שהרישום שלו הצליח פונה ל־Cardcom. אם התשובה לא ברורה (למשל timeout), לא שולחים שוב לפני שבודקים מול Cardcom אם הזיכוי בוצע. בזיכוי הראשון שולחים `AllowMultipleRefunds: true`, אחרת זיכוי חלקי נוסף לא יתאפשר.
9. **אסור לגעת במאפייני `data-bind` של השדות** בעיצוב דף התשלום, ואסור להסתיר שדות עם CSS. כמו כן אסור להסיר את השורה "הסליקה מתבצעת דרך קארדקום".
10. **הרשאת "זיכוי כרטיס או אסימון" נשארת כבויה.** היא מאפשרת להעביר כסף לכל כרטיס, בלי קשר לעסקה מקורית. לאתר מספיקים "חיוב" ו"ביטול".

---

## 4. סביבות ומפתחות

| | חברת בדיקות ("חברת בדיקות - אלפא דוג") | חברה אמיתית (ה־ח.פ של קובי) |
|---|---|---|
| מטרה | פיתוח ובדיקות, בלי כסף אמיתי | השקה, כסף אמיתי |
| ב־Netlify | Previews ו־Branches (וגם `.env.local`) | Live app בלבד |
| כרטיס | פרטי כרטיס הבדיקה ממולאים אוטומטית בדף התשלום | כרטיס אמיתי |

משתני הסביבה:
- `CARDCOM_TERMINAL`: מספר המסוף. לא סודי.
- `CARDCOM_API_NAME`: שם המשתמש של ה־API, הערך שמתחיל ב־`SK-`. סודי.
- `CARDCOM_API_PASSWORD`: הסיסמה. סודי. מוצגת רק פעם אחת כשיוצרים מפתח. אם אבדה, לוחצים "החלף מפתח API".

**שימו לב:** בחברת הבדיקות משתמשים במפתח שנוצר בתוך החברה עצמה (הגדרות, ניהול מפתחות API), ולא בפרטים שנציג של Cardcom שלח (מאמר 506).

**לגבי כרטיס הבדיקה:** הכרטיס שמופיע בתיעוד (4580000000000000, CVV 758, תוקף 06/2026) הוא רק דוגמה לשדה של `Do3DSAndSubmit`, ולא כרטיס בדיקה מתועד. התוקף שלו כבר עבר. משתמשים בכרטיס שממולא אוטומטית בדף של חברת הבדיקות, או בכרטיס ש־Cardcom נתנו לך.

---

## 5. בדיקה ב־Postman, צעד אחרי צעד

**רק עם המפתחות של חברת הבדיקות.**

### הכנה
1. ב־Postman יוצרים Environment בשם `cardcom-test` עם המשתנים: `terminal`, `apiName`, `apiPassword`. את `apiName` ואת `apiPassword` מסמנים כסוג **secret**.
2. **כתובת ל־webhook:** לבדיקה ידנית אפשר לפתוח כתובת זמנית ב־https://webhook.site, שמציגה כל בקשה שמגיעה אליה. משתמשים בה רק בחברת הבדיקות: Cardcom ישלחו לשם פרטי עסקה.
3. בכל בקשה מגדירים Header: `Content-Type: application/json`.

### בקשה 1: יצירת דף תשלום
`POST https://secure.cardcom.solutions/api/v11/LowProfile/Create`
```json
{
  "TerminalNumber": {{terminal}},
  "ApiName": "{{apiName}}",
  "Operation": "ChargeOnly",
  "ReturnValue": "test-order-001",
  "Amount": 97.00,
  "ISOCoinId": 1,
  "Language": "he",
  "ProductName": "קורס בדיקה",
  "SuccessRedirectUrl": "https://adk9.netlify.app/checkout/result?status=ok",
  "FailedRedirectUrl": "https://adk9.netlify.app/checkout/result?status=failed",
  "WebHookUrl": "https://webhook.site/<המזהה-שלך>",
  "Document": {
    "DocumentTypeToCreate": "TaxInvoiceAndReceipt",
    "Name": "לקוח בדיקה",
    "Email": "<המייל-שלך>",
    "IsSendByEmail": true,
    "Products": [{ "Description": "קורס בדיקה", "UnitCost": 97.00, "Quantity": 1 }]
  }
}
```
**מה אמור לחזור:** `ResponseCode: 0`, `LowProfileId` ו־`Url`. אם `ResponseCode` אינו 0, הסיבה כתובה ב־`Description`.

**אם יש שגיאה על `Document`:** ייתכן שמודול המסמכים לא פעיל בחברת הבדיקות, או ששם השדה הוא `TypeToCreate`. התיעוד סותר את עצמו בנקודה הזו. אפשר לנסות שוב בלי `Document`.

### צעד 2: תשלום
1. פותחים את ה־`Url` שחזר בדפדפן ומשלמים עם כרטיס הבדיקה.
2. אחרי התשלום מגיעים לכתובת ההצלחה. הדף `/checkout/result` עוד לא קיים, אז יופיע עמוד "לא נמצא". זה תקין.
3. ב־webhook.site אמורה להופיע הבקשה שנשלחה. **כדאי לשמור צילום שלה:** התיעוד לא מתאר את המבנה שלה, ונצטרך אותו כשנבנה את הקוד.

### בקשה 3: אימות התוצאה
`POST https://secure.cardcom.solutions/api/v11/LowProfile/GetLpResult`
```json
{
  "TerminalNumber": {{terminal}},
  "ApiName": "{{apiName}}",
  "LowProfileId": "<ה-LowProfileId-מבקשה-1>"
}
```
**מה בודקים בתשובה:**
- `ResponseCode` הוא 0;
- `TranzactionInfo.ResponseCode` הוא 0;
- `TranzactionInfo.Amount` הוא 97;
- `ReturnValue` הוא `test-order-001`;
- `DocumentInfo.DocumentNumber` מופיע אם נוצרה חשבונית.

**רושמים את `TranzactionInfo.TranzactionId`**, כי צריך אותו לבקשה הבאה.

### בקשה 4: ביטול העסקה
`POST https://secure.cardcom.solutions/api/v11/Transactions/RefundByTransactionId`
```json
{
  "ApiName": "{{apiName}}",
  "ApiPassword": "{{apiPassword}}",
  "TransactionId": <ה-TranzactionId-מבקשה-3>,
  "CancelOnly": true,
  "AllowMultipleRefunds": true
}
```
**מה אמור לחזור:** `ResponseCode: 0` ו־`NewTranzactionId`.

**לבדיקת זיכוי חלקי:** עושים עסקה חדשה ושולחים `"CancelOnly": false` ו־`"PartialSum": 92.15` (95% מ־97).

**הזיכוי לא יוצר מסמך.** אסור לקרוא ל־`Documents/CancelDoc` אחרי בקשה 4: הוא מנסה לבטל גם את העסקה עצמה, כלומר להחזיר את הכסף פעם שנייה.

**לביטול מלא של עסקה שיש לה חשבונית** משתמשים ב־`Documents/CancelDoc` **במקום** בקשה 4, עם `DocumentNumber` ו־`DocumentType: 1`. הוא מבטל את המסמך ואת העסקה יחד, בסכום המלא בלבד, ומפיק מסמך זיכוי.

**לזיכוי חלקי** עוד לא ידוע איך מפיקים מסמך זיכוי (סעיף 6). לא בונים את זה לפני שמבררים.

---

## 6. מה עוד לא ידוע (לבדוק ב־Swagger או בבדיקה בפועל)

- **המבנה של ה־webhook:** השיטה (method), סוג התוכן והשדות לא מתועדים. בדיקה 2 תגלה אותם.
- **שם השדה לסוג המסמך:** `TypeToCreate` או `DocumentTypeToCreate`.
- **שם השדה לכתובת ההודעה:** במקום אחד כתוב `IndicatorUrl` ובמקום אחר `WebHookUrl`. **עדכון 30.12.2026:** בקשת `LowProfile/Create` עם `WebHookUrl` שמצביע על `localhost` נדחתה עם `ResponseCode 5170: Invalid IndicatorUrl (webhook address)`. כלומר Cardcom קוראת את `WebHookUrl` ובודקת אותו בשם הפנימי `IndicatorUrl`, ו־`localhost` נדחה כבר ביצירת הדף. עוד לא נבדק שהקריאה עצמה מגיעה.
- **רשימת קודי שגיאה:** אין רשימה מלאה מעבר ל־0 (הצלחה), ו־700/701 בתוך `TranzactionInfo`, שמשמעם בדיקה או החזקת סכום שהצליחו (J2/J5).
- **איך מפיקים מסמך זיכוי ל־95%** לפי מדיניות הביטול: לבדוק עם Cardcom ועם קובי.

כשמשהו מהרשימה מתברר, כותבים אותו כאן ובסקיל.

## 7. איפה זה בקוד (ספרינט 7)

התכנון המלא: [sprint-7-payments-draft.md](designs/sprint-7-payments-draft.md). המפתחות וההגדרות ב־Netlify, החזרים ומחיקת הזמנות בדיקה: [admin-setup.md](admin-setup.md#payments-cardcom).

- `src/lib/cardcom.ts`: שתי הקריאות, `createLowProfile` ו־`getLpResult`, עם הגבלת זמן של 15 שניות. כאן נמצאים `DOCUMENT_TYPE` ו־`DECLINE_CODES`.
- `src/lib/payments.ts`: `confirmPayment(orderId)`, שמאמת מול `GetLpResult` ופותח גישה דרך הפונקציה `confirm_order_payment` במסד.
- `src/app/(public)/checkout/[courseSlug]`: דף התשלום והפעולה שפותחת את הדף של Cardcom. `src/app/(public)/checkout/result`: הדף שהקונה חוזר אליו.
- `src/app/api/webhooks/cardcom/route.ts`: ה־webhook, ב־GET וב־POST. הוא לא קורא את גוף הבקשה, רק את `?order=`, ושואל את Cardcom.
- `supabase/migrations/20261229074105_orders_payments.sql`: הטבלאות `orders` ו־`course_groups` והפונקציות.
- משתני הסביבה: `CARDCOM_TERMINAL`, `CARDCOM_API_NAME`, ו־`CARDCOM_LOG_WEBHOOK_BODY` (ב־`.env.example`).

### מה לרשום מהתשלומים הראשונים בחברת הבדיקות

כל תשובה נכתבת בסעיף 6 ובסקיל `.claude/skills/cardcom/SKILL.md`:

1. **ה־webhook:** השיטה (GET או POST) ושמות השדות. מדליקים `CARDCOM_LOG_WEBHOOK_BODY=1` ב־Deploy Previews בלבד, ולוג הפונקציה ב־Netlify מראה את שמות השדות בלי הערכים.
2. **קודי `GetLpResult`:** לתשלום שהצליח, לכרטיס שנדחה, לדף שלא הושלם ולדף שפג תוקפו. קודי הדחייה נכנסים ל־`DECLINE_CODES`.
3. **קריאה שנייה** של `GetLpResult` לאותו `LowProfileId`: מה היא מחזירה.
4. **כרטיס שנדחה:** האם הדף של Cardcom נשאר פתוח לניסיון נוסף.
5. **תשלום ב־Bit:** האם `TranzactionInfo` מחזיר מספר עסקה וסכום כמו בכרטיס. אם לא, ההזמנה תישאר ממתינה ולא תיפתח גישה.
6. **תשלומים (אם קובי מאשר):** האם הסכום שחוזר הוא הסכום המלא ולא תשלום אחד.
7. **`DocumentUrl`:** האם הוא עובד.
