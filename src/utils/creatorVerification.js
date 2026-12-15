// Directory profiles are current; campaign bids can carry older snapshots.
const verificationOf = (creator) => {
  for (const value of [creator?.kyc_verified, creator?.creator_kyc_verified, creator?.profile?.kyc_verified]) {
    if (typeof value === 'boolean') return value;
  }
  const status = creator?.kyc_status ?? creator?.profile?.kyc_status;
  return typeof status === 'string' ? status === 'verified' : undefined;
};

export function creatorVerificationById(campaigns = [], directory = []) {
  const verified = new Map();
  for (const campaign of campaigns) {
    for (const bid of campaign.bids || []) {
      if (bid.creator_id == null) continue;
      const value = verificationOf(bid);
      if (value !== undefined) {
        const id = String(bid.creator_id);
        verified.set(id, Boolean(verified.get(id) || value));
      }
    }
  }
  for (const creator of directory) {
    const id = creator.id ?? creator.creator_id;
    const value = verificationOf(creator);
    if (id != null && value !== undefined) verified.set(String(id), value);
  }
  return verified;
}
