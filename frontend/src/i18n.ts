export type Lang = 'hi' | 'en';

export const labels: Record<string, { hi: string; en: string }> = {
  todayJobs: { hi: 'आज के काम', en: "Today's Jobs" },
  startJob: { hi: 'काम शुरू करें', en: 'Start Job' },
  endJob: { hi: 'काम समाप्त करें', en: 'End Job' },
  startMeter: { hi: 'शुरू का घंटा मीटर', en: 'Start Hour Meter' },
  endMeter: { hi: 'अंत का घंटा मीटर', en: 'End Hour Meter' },
  areaCovered: { hi: 'काम किया क्षेत्र (एकड़)', en: 'Area Covered (Acres)' },
  fieldPhoto: { hi: 'खेत की फोटो', en: 'Field Photo' },
  confirmWork: { hi: 'किसान पुष्टि करें', en: 'Farmer Confirm' },
  disputeWork: { hi: 'आपत्ति / विवाद दर्ज करें', en: 'Report Dispute' },
  stuckPause: { hi: 'मशीन फँसी / रुकना', en: 'Stuck / Pause' },
  addDiesel: { hi: 'डीजल दर्ज करें', en: 'Add Diesel' },
  reportBreakdown: { hi: 'खराबी रिपोर्ट करें', en: 'Report Breakdown' },
  myHours: { hi: 'इस महीने के घंटे', en: 'My Hours This Month' },
  callFarmer: { hi: 'कॉल करें', en: 'Call' },
  navigate: { hi: 'रास्ता', en: 'Navigate' },
  billTitle: { hi: 'किराया बिल', en: 'Rental Bill' },
  noGstNote: { hi: 'कृषि मशीनरी किराए पर GST लागू नहीं है (0%)', en: 'No GST applicable: agricultural machinery hire' },
  amountDue: { hi: 'बकाया राशि', en: 'Balance Due' },
  paid: { hi: 'भुगतान प्राप्त', en: 'Paid' },
  total: { hi: 'कुल राशि', en: 'Total Amount' },
  payUpi: { hi: 'UPI से भुगतान करें', en: 'Pay via UPI' },
  queuePosition: { hi: 'आपकी कतार संख्या', en: 'Your Queue Position' },
  save: { hi: 'सहेजें', en: 'Save' },
  cancel: { hi: 'रद्द करें', en: 'Cancel' },
};

export function t(key: string, lang: Lang): string {
  return labels[key]?.[lang] || labels[key]?.en || key;
}
