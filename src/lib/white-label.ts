export interface WhiteLabelBranding {
  isWhiteLabelled: boolean;
  brandName: string;
  brandLogoUrl: string;
}

const DEFAULT_BRAND_NAME = "OnePath Lab";
const DEFAULT_LOGO_URL = "/onepath-logo.png";

/**
 * Resolve effective software branding from a Lab record or authenticated User object.
 * White labelling overrides only brand name & brand logo (keeping domain unchanged).
 */
export function resolveWhiteLabelBranding(lab?: any, user?: any): WhiteLabelBranding {
  const effectiveLab = lab || user?.lab || null;
  if (!effectiveLab || typeof effectiveLab !== "object") {
    return {
      isWhiteLabelled: false,
      brandName: DEFAULT_BRAND_NAME,
      brandLogoUrl: DEFAULT_LOGO_URL,
    };
  }

  const wlObj = effectiveLab.white_label || effectiveLab.whiteLabel || null;
  let isEnabled = Boolean(
    wlObj?.enabled ??
      effectiveLab.white_label_active ??
      effectiveLab.whiteLabelActive ??
      effectiveLab.white_label_enabled ??
      effectiveLab.whiteLabelEnabled
  );

  // Enforce expiry locally if white_label_expires_at is provided on raw lab payload
  const rawExp = wlObj?.expires_at ?? effectiveLab.white_label_expires_at ?? effectiveLab.whiteLabelExpiresAt;
  if (isEnabled && rawExp) {
    const expTime = new Date(rawExp).setHours(23, 59, 59, 999);
    if (!Number.isNaN(expTime) && Date.now() > expTime) {
      isEnabled = false;
    }
  }

  if (!isEnabled) {
    return {
      isWhiteLabelled: false,
      brandName: DEFAULT_BRAND_NAME,
      brandLogoUrl: DEFAULT_LOGO_URL,
    };
  }

  const customName = String(
    wlObj?.brand_name ||
      effectiveLab.effective_brand_name ||
      effectiveLab.effectiveBrandName ||
      effectiveLab.brand_name ||
      effectiveLab.brandName ||
      effectiveLab.name ||
      effectiveLab.centre_name ||
      DEFAULT_BRAND_NAME
  ).trim();

  const customLogo = String(
    wlObj?.brand_logo_url ||
      effectiveLab.effective_brand_logo_url ||
      effectiveLab.effectiveBrandLogoUrl ||
      effectiveLab.brand_logo_url ||
      effectiveLab.brandLogoUrl ||
      effectiveLab.logo_url ||
      effectiveLab.logoUrl ||
      DEFAULT_LOGO_URL
  ).trim();

  return {
    isWhiteLabelled: true,
    brandName: customName || DEFAULT_BRAND_NAME,
    brandLogoUrl: customLogo || DEFAULT_LOGO_URL,
  };
}
