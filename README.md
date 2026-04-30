# نظام نداء العيادات — نسخة ويب

هذه نسخة جاهزة للرفع على استضافة Node.js مثل Render أو Railway.

## الروابط بعد الرفع

إذا كان رابط موقعك مثل:
https://your-app.onrender.com

افتح في التلفزيونين:
https://your-app.onrender.com/display

وافتح في التابلت:
https://your-app.onrender.com/control

## العيادات الموجودة
- عيادة جراحة العظام
- عيادة الإصابات الرياضية والمناظير

## طريقة الرفع على Render
1. ادخل https://render.com
2. أنشئ حساب أو سجّل دخول
3. اختر New ثم Web Service
4. ارفع هذا المشروع إلى GitHub أو استخدم خيار الرفع المتاح
5. الإعدادات:
   - Build Command: اتركه فارغًا أو اكتب npm install
   - Start Command: npm start
6. بعد النشر سيعطيك Render رابطًا مباشرًا.

## ملاحظة مهمة
هذه النسخة ليست Static HTML فقط، بل تحتاج Node.js لأن التحكم والتلفزيونات تتحدث مباشرة عبر WebSocket.
