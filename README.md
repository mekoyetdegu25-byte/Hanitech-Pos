# HANITECH Table POS & Business Tracker Module

ይህ ሞጁል ለ **HANITECH POS & Business Tracker** የተዘጋጀ ዘመናዊ የ **Firebase Firestore** Web Module ነው።

## የተካተቱ ክፍሎች
- **ደንበኛ (QR Table):** በጠረጴዛ ቁጥር (`?table=T-01`) ሜኑ መምረጥ፣ ማስታወሻ ማከል፣ ትዕዛዝ መላክ፣ አስተናጋጅ መጥራት እና ሂሳብ መጠየቅ።
- **አስተናጋጅ & ሂሳብ:** የጠረጴዛዎችን ሁኔታ በቀለም ማየት፣ ማንቂያ መቀበል፣ ክፍያ ማስገባት እና የእያንዳንዱን አስተናጋጅ የቀን **Cash / Digital** ሂሳብ ማወራረድ (`settlements`)።
- **ገቢ & ወጪ:** በ **ዛሬ (ቀን)**፣ **ይህ ወር** እና **ዘንድሮ (ዓመት)** ገቢን፣ ወጪን እና የተጣራ ትርፍ (`Net Profit`) ማስላት።
- **የሰራተኛ ደሞዝ:** አዲስ ሰራተኛ መመዝገብ፣ ቅድመ-ክፍያ (`Advance`) ማከል እና ደሞዝ ሲከፈል በቀጥታ ወደ `expenses` (`category: "salary"`) ማስገባት።

## አጠቃቀም
1. ፋይሎቹን በ **GitHub Pages** ወይም በ Local Server (`Live Server` / `npx serve`) ይክፈቱ።
2. Firebase Project (`hanitech-pos-system`) ውስጥ **Firestore Database** መከፈቱን ያረጋግጡ።
3. የQR ሊንክ ለጠረጴዛዎች ለመጠቀም `?table=T-01`፣ `?table=T-02` በማለት ይላኩ።
