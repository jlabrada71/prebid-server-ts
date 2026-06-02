export type BidderName = string;

export const BidderReserved = {
  All: 'all',
  Context: 'context',
  Data: 'data',
  General: 'general',
  GPID: 'gpid',
  Prebid: 'prebid',
  SKAdN: 'skadn',
  TID: 'tid',
  AE: 'ae',
  IGS: 'igs',
} as const;

export const coreBidderNames: readonly BidderName[] = [
  '33across','aax','aceex','acuityads','adagio','adelement','adf','adgeneration','adhese',
  'adkernel','adkernelAdn','adman','admatic','admixer','adnuntius','adot','adpone','adprime',
  'adquery','adrino','adtarget','adtrgtme','adtonos','adtelligent','aduptech','advangelists',
  'adverxo','adview','adxcg','adyoulike','afront','aidem','aja','akcelo','algorix','alkimi',
  'alliance_gravity','amx','apacdex','appnexus','appush','aso','audienceNetwork','automatad',
  'avocet','axis','axonix','beachfront','beintoo','bematterfull','beop','between','beyondmedia',
  'bidmachine','bidmatic','bidmyadz','bidscube','bidstack','bidtheatre','bigoad','blasto','bliink',
  'blis','blue','bluesea','bmtm','boldwin','boldwin_rapid','brave','bwx','cadent_aperture_mx','ccx',
  'clydo','cointraffic','coinzilla','colossus','compass','concert','connatix','connectad','consumable',
  'contxtful','conversant','copper6ssp','cpmstar','criteo','cwire','datablocks','decenterads',
  'deepintent','definemedia','dianomi','displayio','edge226','dmx','driftpixel','elementaltv','emtv',
  'emx_digital','eplanning','epom','escalax','exco','e_volution','feedad','flatads','flipp',
  'freewheelssp','fwssp','frvradn','gamma','gamoshi','globalsun','goldbach','grid','gumgum',
  'huaweiads','imds','impactify','improvedigital','infytv','inmobi','insticator','intenze',
  'interactiveoffers','invibes','iqx','iqzone','ix','jixie','kargo','kayzen','kidoz','kiviads',
  'lm_kiviads','kobler','krushmedia','kueezrtb','lemmadigital','limelightDigital','lockerdome',
  'logan','logicad','loopme','loyal','lunamedia','mabidder','madsense','madvertise','marsmedia',
  'mediafuse','mediago','medianet','mediasquare','melozen','metax','mgid','mgidX','msft',
  'minutemedia','missena','mobfoxpb','mobilefuse','mobkoi','motorik','nativery','nativo',
  'nextmillennium','nexx360','nobid','ogury','oms','onetag','openweb','openx','operaads',
  'optidigital','oraki','orbidder','outbrain','ownadx','pangle','pgamssp','playdigo','pubmatic',
  'pubrise','pubnative','pulsepoint','pwbid','qt','readpeak','rediads','relevantdigital',
  'resetdigital','revcontent','richaudience','rise','roulax','rtbhouse','rtbstack','rubicon',
  'seedingAlliance','seedtag','sa_lunamedia','sharethrough','showheroes','silvermob','silverpush',
  'smaato','smartadserver','smarthub','smartrtb','smartx','smartyads','smilewanted','smoot',
  'smrtconnect','sonobi','sovrn','sovrnXsp','sparteo','sspBC','startio','stroeerCore','taboola',
  'tadvertising_blis','tappx','teads','telaria','teqblaze','theadx','thetradedesk','tpmn',
  'tradplus','trafficgate','triplelift','triplelift_native','trustedstack','trustx','ucfunnel',
  'undertone','unicorn','unruly','vidazoo','videobyte','videoheroes','vidoomy','visiblemeasures',
  'visx','vox','vrtcal','vungle','xeworks','yahooAds','yandex','yeahmobi','yieldlab','yieldmo',
  'yieldone','zentotem','zeroclickfraud','zeta_global_ssp','zmaticoo',
];

const allKnownBidders: ReadonlySet<string> = new Set([
  ...Object.values(BidderReserved),
  ...coreBidderNames,
]);

export function normalizeBidderName(name: string): BidderName | null {
  const trimmed = name.trim().toLowerCase();
  if (allKnownBidders.has(trimmed)) return trimmed;
  // Some bidder names are mixed-case (e.g. adkernelAdn) — try trimmed original too
  const trimmedOriginal = name.trim();
  if (allKnownBidders.has(trimmedOriginal)) return trimmedOriginal;
  return null;
}

export function buildBidderMap(): Map<BidderName, BidderName> {
  const m = new Map<BidderName, BidderName>();
  for (const b of coreBidderNames) {
    m.set(b, b);
  }
  return m;
}
