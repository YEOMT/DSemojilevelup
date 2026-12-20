/** Touch, pen and mouse share geometry. A short window also needs the compact rails. */
export function compactLayout({width,height}) {
  return width>0 && (width<1024 || height<510);
}

export function handheldLayout({touchPoints=0,coarse=false,mobile=false,width}) {
  return touchPoints > 0 && (coarse || mobile) && width > 0 && width < 1024;
}

export function portableInput(win) {
  return win.navigator?.maxTouchPoints > 0 &&
    (win.matchMedia?.('(pointer: coarse)').matches || win.matchMedia?.('(any-pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(win.navigator.userAgent));
}

/** A narrow, taller window is playable in portrait, regardless of device name. */
export function portraitLayout({width,height}) {
  return width > 0 && width <= 1100 && height > width;
}
