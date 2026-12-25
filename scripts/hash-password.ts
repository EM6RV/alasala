import bcrypt from "bcryptjs";

const password = process.argv[2];
if (!password || password.length < 8) {
  console.error('الاستعمال: npm run hash -- "كلمة-مرور من 8 أحرف على الأقل"');
  process.exit(1);
}
const hash = bcrypt.hashSync(password, 12);
console.log(`\nفي Render:\n${hash}\n\nفي ملف .env.local:\nADMIN_PASSWORD_HASH=${hash.replace(/\$/g, "\\$")}`);
