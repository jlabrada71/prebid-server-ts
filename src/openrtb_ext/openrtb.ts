export interface OrtbBanner {
  w?: number;
  h?: number;
  format?: Array<{ w: number; h: number }>;
  mimes?: string[];
}

export interface OrtbVideo {
  mimes?: string[];
  minduration?: number;
  maxduration?: number;
  protocols?: number[];
  w?: number;
  h?: number;
}

export interface OrtbNative {
  request?: string;
  ver?: string;
}

export interface OrtbImp {
  id: string;
  banner?: OrtbBanner;
  video?: OrtbVideo;
  native?: OrtbNative;
  bidfloor?: number;
  bidfloorcur?: string;
  ext?: Record<string, unknown>;
}

export interface OrtbApp {
  id?: string;
  bundle?: string;
  publisher?: { id?: string };
}

export interface OrtbSite {
  page?: string;
  domain?: string;
  publisher?: { id?: string };
}

export interface OrtbUser {
  id?: string;
  buyeruid?: string;
  ext?: Record<string, unknown>;
}

export interface OrtbDevice {
  ua?: string;
  ip?: string;
  ipv6?: string;
  geo?: { lat?: number; lon?: number; country?: string };
}

export interface OrtbRegs {
  coppa?: number;
  ext?: Record<string, unknown>;
}

export interface OrtbSource {
  tid?: string;
  ext?: Record<string, unknown>;
}

export interface OrtbBidRequest {
  id: string;
  imp: OrtbImp[];
  site?: OrtbSite;
  app?: OrtbApp;
  user?: OrtbUser;
  device?: OrtbDevice;
  regs?: OrtbRegs;
  source?: OrtbSource;
  tmax?: number;
  test?: number;
  at?: number;
  cur?: string[];
  ext?: Record<string, unknown>;
}

export interface OrtbBid {
  id: string;
  impid: string;
  price: number;
  adid?: string;
  adm?: string;
  adomain?: string[];
  crid?: string;
  w?: number;
  h?: number;
  dealid?: string;
  cat?: string[];
  mtype?: number;
  dur?: number;
  ext?: Record<string, unknown>;
}

export interface OrtbSeatBid {
  bid: OrtbBid[];
  seat: string;
  ext?: Record<string, unknown>;
}

export interface OrtbBidResponse {
  id: string;
  seatbid?: OrtbSeatBid[];
  bidid?: string;
  cur?: string;
  nbr?: number;
  ext?: Record<string, unknown>;
}
