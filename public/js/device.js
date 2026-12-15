/**
 * Detecta sistema operacional móvel e navegadores internos (WebView) de redes sociais.
 */
export function detectDeviceEnvironment(
  userAgent = typeof navigator !== 'undefined' ? navigator.userAgent || '' : ''
) {
  const ua = userAgent;
  const hasTouchMac =
    typeof navigator !== 'undefined' &&
    navigator.platform === 'MacIntel' &&
    navigator.maxTouchPoints > 1;

  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (!userAgent && hasTouchMac);
  const isAndroid = /Android/i.test(ua);

  const isInstagram = /Instagram/i.test(ua);
  const isTikTok = /TikTok|BytedanceWebview|musical_ly|Trill/i.test(ua);
  const isFacebook = /FBAN|FBAV|FB_IAB/i.test(ua);
  const isKwai = /Kwai/i.test(ua);

  const isInAppWebView = isInstagram || isTikTok || isFacebook || isKwai;

  let webViewName = null;
  if (isInstagram) webViewName = 'Instagram';
  else if (isTikTok) webViewName = 'TikTok';
  else if (isFacebook) webViewName = 'Facebook';
  else if (isKwai) webViewName = 'Kwai';

  return {
    os: isIOS ? 'ios' : isAndroid ? 'android' : 'desktop',
    isIOS,
    isAndroid,
    isInAppWebView,
    webViewName,
    preferredBrowser: isIOS ? 'Safari' : 'Chrome',
  };
}
