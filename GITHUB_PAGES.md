# دليل نشر OtakuFlQma Rating Studio على GitHub Pages

أصبح المشروع مهيأً تماماً للعمل كـ Single Page Application (SPA) على **GitHub Pages** مع دعم كامل للـ AniList GraphQL المباشر، ومحطة Tenrai التجريبية، واستيراد تقييمات IMDb اليدوية عبر ملفات JSON، وتصدير الإنفوجرافيك بجودة عالية دون الحاجة لخادم خلفي (Node.js/Express).

---

## الخطوات السريعة للنشر:

### 1. إنشاء مستودع جديد على GitHub
1. اذهب إلى [GitHub](https://github.com) وأنشئ مستودعاً جديداً (Repository) وليكن باسم `otakuflqma-studio` (يمكنك جعله عاماً Public أو خاصاً Private حسب رغبتك).
2. لا تقم بإنشاء README أو .gitignore أثناء الإنشاء.

### 2. رفع المشروع إلى مستودع GitHub
افتح موجه الأوامر (Terminal) في مجلد المشروع ونفذ الأوامر التالية:

```bash
git init
git add .
git commit -m "Initial OtakuFlQma Studio release for GitHub Pages"
git branch -M main
git remote add origin https://github.com/اسم_المستخدم_الخاص_بك/otakuflqma-studio.git
git push -u origin main
```
*(استبدل `اسم_المستخدم_الخاص_بك` باسم حسابك على GitHub وصيغة اسم المستودع)*

### 3. تفعيل GitHub Pages وإعدادات النشر
1. في مستودعك على GitHub، اذهب إلى تبويب **Settings** (الإعدادات).
2. من القائمة الجانبية اليسرى، انقر على **Pages**.
3. تحت قسم **Build and deployment**:
   - **Source**: اختر **GitHub Actions**.
4. سيقوم ملف الـ Workflow المضمن في المشروع (`.github/workflows/deploy.yml`) تلقائياً ببناء المشروع (`npm run build`) ونشره على GitHub Pages فور إتمام الرفع.

### 4. زيارة موقعك المنشور
بعد دقيقة أو دقيقتين من نجاح الرفع، ستجد رابط موقعك جاهزاً في إعدادات GitHub Pages هكذا:
`https://اسم_المستخدم.github.io/otakuflqma-studio/`
