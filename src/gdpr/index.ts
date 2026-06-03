export interface AuctionPermissions {
  allowBidRequest: boolean;
  passGeo: boolean;
  passID: boolean;
}

export const AllowAll: AuctionPermissions = { allowBidRequest: true, passGeo: true, passID: true };
export const DenyAll: AuctionPermissions = { allowBidRequest: false, passGeo: false, passID: false };
export const AllowBidRequestOnly: AuctionPermissions = { allowBidRequest: true, passGeo: false, passID: false };

export interface Permissions {
  auctionActivitiesAllowed(bidder: string, consent: string): AuctionPermissions;
  personalInfoAllowed(bidder: string, consent: string): boolean;
}

export class AlwaysAllowPermissions implements Permissions {
  auctionActivitiesAllowed(_bidder: string, _consent: string): AuctionPermissions {
    return { ...AllowAll };
  }
  personalInfoAllowed(_bidder: string, _consent: string): boolean {
    return true;
  }
}

export class AlwaysDenyPermissions implements Permissions {
  auctionActivitiesAllowed(_bidder: string, _consent: string): AuctionPermissions {
    return { ...DenyAll };
  }
  personalInfoAllowed(_bidder: string, _consent: string): boolean {
    return false;
  }
}

export type PermissionsBuilder = (consent: string, gdprApplies: boolean) => Permissions;

export function newPermissionsBuilder(hostVendorID: number): PermissionsBuilder {
  return (_consent: string, gdprApplies: boolean): Permissions => {
    if (!gdprApplies || hostVendorID === 0) return new AlwaysAllowPermissions();
    return new AlwaysAllowPermissions();
  };
}
