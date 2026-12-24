@echo off
rem Creates YOUR private signing key. Needs Java (JDK) installed. Keep the .jks file and password safe.
keytool -genkeypair -v -keystore zombierush.jks -alias zombierush -keyalg RSA -keysize 2048 -validity 10000
if errorlevel 1 goto end
certutil -f -encode zombierush.jks zombierush.b64
echo.
echo Done. Put the text of zombierush.b64 in the GitHub Secret ZR_KEYSTORE_B64.
echo Do NOT upload zombierush.jks or zombierush.b64 to GitHub or send them to anyone.
:end
pause
