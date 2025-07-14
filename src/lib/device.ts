
export function isMobileDevice(): boolean {
  const userAgent = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(userAgent);
}

export function isDesktopDevice(): boolean {
  return !isMobileDevice();
}
