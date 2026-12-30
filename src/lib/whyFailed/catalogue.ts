/**
 * Why did this fail? -- the catalogue.
 *
 * The API refuses with a plain English sentence (HTTP 200, success:false). This
 * file turns the sentences into a reason and a way out, in English and in
 * Bangla. It only EXPLAINS -- nothing here changes data.
 *
 * The source list is docs/refusal-survey.md. Rules are tried in order, so a
 * specific sentence goes above the family it belongs to. A server sentence that
 * reaches the end unmatched is simply "cause not known" in the dialog.
 */

export type Say = { en: string; bn: string };
export type Explanation = { en: string; bn: string; fix: Say };
type Rule = { re: RegExp; ex: Explanation };

const fix = (en: string, bn: string): Say => ({ en, bn });

const F_REPORT = fix(
  'Nothing you can change from here. Press "Report to owner" so it can be looked at.',
  'এখান থেকে আপনার করার কিছু নেই। "মালিককে জানান" চাপুন, যাতে বিষয়টি দেখা যায়।',
);
const F_RETRY = fix(
  'Try once more. If it fails again, press "Report to owner".',
  'আরেকবার চেষ্টা করুন। আবার না হলে "মালিককে জানান" চাপুন।',
);
const F_PERM = fix(
  'Ask the owner or admin of your company to give your role this permission (Roles screen), then sign in again.',
  'কোম্পানির মালিক বা অ্যাডমিনকে বলুন Roles থেকে আপনার ভূমিকায় এই অনুমতি দিতে, তারপর আবার লগইন করুন।',
);
const F_DUP = fix(
  'Search the list: the entry may already be there, so open and edit that one. Otherwise use a different name or code.',
  'তালিকায় খুঁজে দেখুন — এন্ট্রিটি আগেই থাকতে পারে, থাকলে সেটিই সম্পাদনা করুন। না হলে আলাদা নাম বা কোড দিন।',
);
const F_INUSE = fix(
  'Remove or move the records that use it first. If the screen has an Active/Inactive switch, set it Inactive instead.',
  'যে রেকর্ডগুলো এটি ব্যবহার করছে সেগুলো আগে সরান বা অন্যত্র নিন। স্ক্রিনে Active/Inactive থাকলে সেটি Inactive করে রাখুন।',
);
const F_NARROW = fix(
  'Pick a shorter From and To date range and run it again.',
  'তারিখের সীমা ছোট করে (শুরু ও শেষ তারিখ) আবার চালান।',
);
const F_DATES = fix(
  'Correct the dates so the end is on or after the start.',
  'তারিখ ঠিক করুন — শেষের তারিখ শুরুর তারিখের সমান বা পরে হতে হবে।',
);
const F_REFRESH = fix(
  'Reload the page and choose the record again from the list.',
  'পেজ রিলোড করে তালিকা থেকে রেকর্ডটি আবার নির্বাচন করুন।',
);
const F_OTHERBRANCH = fix(
  'Switch to the branch this record belongs to (Switch Branch), then try again.',
  'রেকর্ডটি যে শাখার, সেই শাখায় যান (Switch Branch), তারপর আবার চেষ্টা করুন।',
);
const F_MODULE = fix(
  'The owner can switch it on in Branch Settings, Modules step. Ask the owner, or press "Report to owner".',
  'মালিক Branch Settings-এর Modules ধাপ থেকে এটি চালু করতে পারেন। মালিককে বলুন, অথবা "মালিককে জানান" চাপুন।',
);
const F_PATCH = fix(
  'The software on the server is behind this screen. Only the owner can update it: press "Report to owner".',
  'সার্ভারের সফটওয়্যার এই স্ক্রিনের চেয়ে পুরনো আছে। হালনাগাদ শুধু মালিক করতে পারেন — "মালিককে জানান" চাপুন।',
);
const F_REASON = fix(
  'Type the reason in the reason box, then save again.',
  'কারণের ঘরে কারণ লিখে আবার সংরক্ষণ করুন।',
);
const F_PICK = fix(
  'Choose the missing item from its list, then save again.',
  'ঘাটতি থাকা ঘরটি তালিকা থেকে নির্বাচন করুন, তারপর আবার সংরক্ষণ করুন।',
);
const F_SALEBACK = fix(
  'Do not edit it. Post a Sales Return for the delivered goods instead.',
  'এটি সম্পাদনা করবেন না। যা ডেলিভারি হয়ে গেছে তার জন্য Sales Return করুন।',
);

const x = (re: RegExp, en: string, bn: string, f: Say): Rule => ({ re, ex: { en, bn, fix: f } });

/* Order matters: specific sentences first, families last. */
export const RULES: Rule[] = [
  /* -- exact cases that a broader rule below would explain wrongly ------------ */
  x(/^It is already out\. Take it back/i,
    'This asset is already handed out to someone.',
    'সম্পদটি আগেই কারো হাতে দেওয়া আছে।',
    fix('Record its return first (Asset Custody), then hand it out again.', 'আগে ফেরত নেওয়ার এন্ট্রি দিন (Asset Custody), তারপর আবার হস্তান্তর করুন।')),
  x(/^That asset has already left the register/i,
    'This asset has already been disposed of and is no longer on the register.',
    'সম্পদটি আগেই বিক্রি বা বাতিল হয়ে নিবন্ধন থেকে বেরিয়ে গেছে।',
    fix('Nothing more to do on it. Open Asset Disposal to see how it was disposed of.', 'এতে আর কিছু করার নেই। কীভাবে নিষ্পত্তি হয়েছিল তা দেখতে Asset Disposal খুলুন।')),
  x(/^The file is already at this stage/i,
    'This import file is already at the stage you asked for.',
    'ইমপোর্ট ফাইলটি আপনার চাওয়া ধাপে আগেই আছে।',
    fix('Reload the import list and look at the file\'s current status before pressing the button again.', 'ইমপোর্ট তালিকা রিলোড করে ফাইলের বর্তমান অবস্থা দেখুন, তারপর আবার বোতাম চাপুন।')),
  x(/^Say what is wrong with it/i,
    'A reason is needed before a room can be marked out of order.',
    'রুম অচল হিসেবে চিহ্নিত করার আগে কারণ লিখতে হয়।',
    fix('Write what is wrong with the room in the reason box, then save.', 'কারণের ঘরে রুমের সমস্যাটি লিখে তারপর সংরক্ষণ করুন।')),
  /* -- sign-in and permission -------------------------------------------- */
  x(/^(You are not authenticated|Please login to continue)/i,
    'Your sign-in is not valid, or it has expired.',
    'আপনার সাইন-ইন বৈধ নেই, অথবা মেয়াদ শেষ হয়ে গেছে।',
    fix('Sign out, then sign in again.', 'লগআউট করে আবার লগইন করুন।')),
  x(/^You are not allowed to /i,
    'Your role does not have permission for this action.',
    'এই কাজের অনুমতি আপনার ভূমিকায় (Role) নেই।',
    F_PERM),
  x(/^Voucher reject\/clear is not available from Approval Center/i,
    'Rejecting or clearing a voucher cannot be done from the Approval Center.',
    'Approval Center থেকে ভাউচার বাতিল বা পরিষ্কার করা যায় না।',
    fix('Open the voucher from its own screen to change it.', 'ভাউচারটি তার নিজের স্ক্রিন থেকে খুলে বদলান।')),

  /* -- approved vouchers -------------------------------------------------- */
  x(/^Approved loan cannot be edited/i,
    'The loan is approved, so it is locked.',
    'ঋণটি অনুমোদিত, তাই বদলানো যাবে না।',
    fix('Cancel the approval first, then edit the loan.', 'আগে অনুমোদন বাতিল করুন, তারপর ঋণ সম্পাদনা করুন।')),
  x(/^Approved attendance cannot be deleted/i,
    'The attendance is approved, so it cannot be deleted.',
    'হাজিরাটি অনুমোদিত, তাই মোছা যাবে না।',
    fix('Cancel the approval first, then delete it.', 'আগে অনুমোদন বাতিল করুন, তারপর মুছুন।')),
  x(/(voucher|^.+) (is|already) approved|is approved(!|\.|,| and)|^This voucher is approved/i,
    'The voucher is approved, and an approved voucher is locked.',
    'ভাউচারটি অনুমোদিত, আর অনুমোদিত ভাউচার তালা দেওয়া থাকে।',
    fix('First remove the approval (Admin, Approval Remove), then edit it. If you cannot, ask whoever approves vouchers.',
      'ভাউচারটি অনুমোদিত। আগে অনুমোদন বাতিল করুন (Admin → Approval Remove), তারপর সম্পাদনা করুন। না পারলে যিনি অনুমোদন দেন তাঁকে বলুন।')),
  x(/restructured in the accounts module/i,
    'This voucher was reorganised in the Accounts module, so it can no longer be edited on this screen.',
    'ভাউচারটি Accounts মডিউলে নতুন করে সাজানো হয়েছে, তাই এই স্ক্রিনে আর সম্পাদনা চলে না।',
    fix('Open the voucher in the Accounts module and change it there.', 'Accounts মডিউলে ভাউচারটি খুলে সেখান থেকে বদলান।')),
  x(/^Only the branch this (voucher|issue) belongs to can/i,
    'Only the branch that created this record can change it.',
    'যে শাখা রেকর্ডটি তৈরি করেছে, শুধু সেই শাখাই এটি বদলাতে পারে।',
    F_OTHERBRANCH),
  x(/^This voucher has no accounting entry/i,
    'The voucher has no accounting entry, so there is nothing to show or fix.',
    'ভাউচারটির কোনো হিসাব-এন্ট্রি নেই, তাই দেখানো বা ঠিক করার কিছু নেই।',
    F_REPORT),
  x(/^This voucher already balances|This voucher has a known repair/i,
    'The voucher is already balanced, or the difference cannot be put on that line.',
    'ভাউচারটি আগেই মিলে আছে, অথবা ওই লাইনে ফারাকটি বসানো যায় না।',
    fix('Nothing to fix here. If the report still looks wrong, press "Report to owner".', 'এখানে ঠিক করার কিছু নেই। রিপোর্ট তবু ভুল দেখালে "মালিককে জানান" চাপুন।')),
  x(/^That voucher is not a (purchase|labour) invoice/i,
    'The voucher number belongs to a different kind of voucher.',
    'ভাউচার নম্বরটি অন্য ধরনের ভাউচারের।',
    fix('Check the voucher number and use the screen that matches its type.', 'ভাউচার নম্বর মিলিয়ে দেখুন এবং সেই ধরনের স্ক্রিন ব্যবহার করুন।')),
  x(/^This invoice was written on the .+ form/i,
    'This invoice was made on a different form, so it cannot be edited here.',
    'এই ইনভয়েস অন্য ফর্মে লেখা হয়েছিল, তাই এখানে সম্পাদনা চলে না।',
    fix('Open the invoice from the form it was written on.', 'যে ফর্মে লেখা হয়েছিল সেখান থেকে ইনভয়েসটি খুলুন।')),

  /* -- date and range limits ---------------------------------------------- */
  x(/more than a year|at most 31 days|more than 31 days|twelve months at the most|period of at most|Check them$/i,
    'The date range asked for is too long.',
    'যে তারিখের সীমা দিয়েছেন সেটি অনেক বড়।',
    F_NARROW),
  x(/(end|to)\b.{0,30}\b(is |cannot be )?(before|earlier than) (the )?(start|from)|ends before it starts|cannot be before its start|wrong way round|before the start|cannot be earlier than the Start/i,
    'The end is before the start.',
    'শেষের তারিখ বা নম্বর শুরুর আগে পড়েছে।',
    F_DATES),
  x(/is not a valid date|payment date is not a date|Enter a valid (Current|Change) Date|Start voucher number is not valid|is not a valid voucher number|not a telephone number/i,
    'A value is not in the right form (a date, voucher number or phone number).',
    'একটি ঘরের মান সঠিক ধরনের নয় (তারিখ, ভাউচার নম্বর বা ফোন নম্বর)।',
    fix('Correct that field and try again.', 'ঘরটি ঠিক করে আবার চেষ্টা করুন।')),
  x(/At most 20 ranges/i,
    'Only 20 ranges can be saved.', 'সর্বোচ্চ ২০টি সীমা সংরক্ষণ করা যায়।',
    fix('Delete a range you do not need, then save.', 'দরকার নেই এমন একটি সীমা মুছে তারপর সংরক্ষণ করুন।')),

  /* -- module / feature switched off -------------------------------------- */
  x(/Year closing is switched off/i,
    'Year closing is not turned on for this company.',
    'এই কোম্পানির জন্য বছর-সমাপনী (Year Closing) চালু নেই।',
    fix('Turn it on in the company screen first, then close the year.', 'আগে কোম্পানি স্ক্রিন থেকে এটি চালু করুন, তারপর বছর বন্ধ করুন।')),
  x(/switched off for this branch|not enabled for this branch|has not switched on|No switched-on device/i,
    'This feature is turned off for the current branch.',
    'এই সুবিধাটি বর্তমান শাখায় বন্ধ করা আছে।',
    F_MODULE),
  x(/No cutoff date is set/i,
    'No cutoff date is set for this branch.',
    'এই শাখায় কাটঅফ তারিখ দেওয়া নেই।',
    fix('Set the cutoff date on Branch Setup, Product Setup, then try again.', 'Branch Setup → Product Setup-এ কাটঅফ তারিখ দিন, তারপর আবার চেষ্টা করুন।')),

  /* -- posted / closed / locked records ----------------------------------- */
  x(/posted or closed file cannot be changed|Posting and closing are done from their own screens|file is already at this stage/i,
    'The file is posted or closed, so it is locked.',
    'ফাইলটি পোস্ট বা বন্ধ করা হয়ে গেছে, তাই তালা দেওয়া।',
    fix('If it must change, un-post it first (with a reason) from the file screen, then edit.', 'বদলাতে হলে ফাইল স্ক্রিন থেকে (কারণ লিখে) আগে আনপোস্ট করুন, তারপর সম্পাদনা করুন।')),
  x(/^Write why the file is being unposted|Write a reason to move the file back/i,
    'A reason is needed to move the file back.', 'ফাইল পিছনে নিতে কারণ লিখতে হয়।', F_REASON),
  x(/file number can only be changed while the file is a draft|Only a draft (file|batch)/i,
    'Only a draft can be changed or deleted; this one is already posted.',
    'শুধু খসড়া (Draft) বদলানো বা মোছা যায়; এটি আগেই পোস্ট হয়েছে।',
    fix('Reverse the posted one first, then edit or delete it.', 'পোস্ট করা এন্ট্রিটি আগে রিভার্স করুন, তারপর সম্পাদনা বা মুছুন।')),
  x(/That month has already been closed/i,
    'That month is closed.', 'ওই মাসটি বন্ধ করা হয়ে গেছে।',
    fix('Re-open the month first if the entry has to change.', 'এন্ট্রি বদলাতে হলে আগে মাসটি আবার খুলুন।')),
  x(/This is the only salary of this employee|already on a salary sheet|salary revision is already cancelled|Salary cannot be regenerated|Salary already generated|Nothing to generate for this month|Something went wrong while generating salary|Choose a salary structure|Missing voucher, employee or month/i,
    'The salary step cannot be done in the current state of the salary records.',
    'বেতনের রেকর্ডের বর্তমান অবস্থায় এই ধাপটি করা যাচ্ছে না।',
    fix('Open the salary sheet or the payment voucher mentioned, cancel or reverse it, then generate again. For a new employee, give a salary structure first.',
      'যে বেতন-শিট বা পেমেন্ট ভাউচারের কথা বলা হয়েছে সেটি আগে বাতিল বা রিভার্স করুন, তারপর আবার তৈরি করুন। নতুন কর্মীর ক্ষেত্রে আগে বেতন কাঠামো দিন।')),
  x(/system pay head cannot be changed|percent pay head needs a base|pay heads chosen is not this company|Flexible salary components are not set up/i,
    'A pay head setting is not allowed.', 'বেতনের খাত (Pay Head) সংক্রান্ত একটি সেটিং অনুমোদিত নয়।',
    fix('System pay heads are fixed; for your own pay heads choose Basic or Gross as the base. If it still fails, press "Report to owner".',
      'সিস্টেমের পে-হেড বদলানো যায় না; নিজের পে-হেডে বেস হিসেবে Basic বা Gross নির্বাচন করুন। তবু না হলে "মালিককে জানান" চাপুন।')),

  /* -- duplicates --------------------------------------------------------- */
  x(/^The .+ already exists/i,
    'That order or document number is already used.', 'এই নম্বরটি আগেই ব্যবহার হয়েছে।',
    fix('Use a different number, or open the existing one from the list.', 'অন্য নম্বর দিন, অথবা তালিকা থেকে আগেরটি খুলুন।')),
  x(/^Already has an opening|Transaction already exists for this product/i,
    'An opening entry already exists.', 'এর ওপেনিং এন্ট্রি আগেই আছে।',
    fix('Change the existing opening from the Opening screens instead of adding a second one.', 'আরেকটি যোগ না করে Opening স্ক্রিন থেকে আগেরটি বদলান।')),
  x(/An opening entry is changed from the Opening screens/i,
    'An opening entry cannot be changed from this screen.', 'ওপেনিং এন্ট্রি এই স্ক্রিন থেকে বদলানো যায় না।',
    fix('Open the Opening screen for it and change it there.', 'এর Opening স্ক্রিন খুলে সেখান থেকে বদলান।')),
  x(/already (exists|on the list|registered|configured|mapped|keeps a|uses this serial)|already has a (facility|floor|room|code)|Another setting already covers|is on the (kit|list) twice|An item with this name/i,
    'The same entry already exists, so a copy cannot be added.',
    'একই এন্ট্রি আগেই আছে, তাই আরেকটি যোগ করা যায় না।',
    F_DUP),
  x(/already has a (roster|leave)|approved leave|leave application/i,
    'This employee already has a roster or leave for that date.',
    'ওই তারিখে কর্মীর রোস্টার বা ছুটি আগেই আছে।',
    fix('Open that roster or leave, change or cancel it, then add the new one.', 'আগের রোস্টার বা ছুটি খুলে বদলান বা বাতিল করুন, তারপর নতুনটি দিন।')),
  x(/employee is already mapped on another code|device code is already mapped|No other device was chosen|Run 2026_11_28_attendance_device_users/i,
    'The device code or employee is already tied to something else on this device.',
    'এই ডিভাইসে কোডটি বা কর্মীটি আগেই অন্য কিছুর সাথে যুক্ত আছে।',
    fix('Look at the device user list and remove or change the old mapping first.', 'ডিভাইসের ব্যবহারকারী তালিকা দেখে আগের সংযোগটি সরান বা বদলান।')),
  x(/An asset with this code already exists/i,
    'Another asset already uses this code (the code goes on the sticker, so it must be its own).',
    'এই কোড অন্য একটি সম্পদে আগেই ব্যবহার হয়েছে (কোড স্টিকারে লাগে, তাই আলাদা হতে হবে)।',
    fix('Give this asset a different code.', 'এই সম্পদের জন্য আলাদা কোড দিন।')),
  x(/This is a shared account and cannot be edited/i,
    'This is a shared system account, so it cannot be edited.',
    'এটি সিস্টেমের শেয়ার্ড অ্যাকাউন্ট, তাই সম্পাদনা করা যায় না।',
    fix('Create your own account for this purpose, or ask the owner.', 'এই কাজের জন্য নিজের একটি অ্যাকাউন্ট খুলুন, অথবা মালিককে বলুন।')),

  /* -- cannot delete / remove: in use ------------------------------------- */
  x(/stock from another transaction/i,
    'The product has stock from another transaction.', 'পণ্যটির স্টক অন্য লেনদেন থেকে এসেছে।',
    fix('A product with other transactions cannot be deleted. Set it Inactive, or clear those transactions first.', 'অন্য লেনদেন থাকা পণ্য মোছা যায় না। এটি Inactive করুন, অথবা সেই লেনদেনগুলো আগে সরান।')),
  x(/in more than one purchase invoice|returned to a supplier|has been sold and can never|more than one line, so it cannot be deleted|dated on or after the cutoff date/i,
    'This product has other records, so it cannot be deleted.', 'পণ্যটির সাথে অন্য রেকর্ড যুক্ত, তাই মোছা যাবে না।',
    fix('Keep the product and set it Inactive instead.', 'পণ্যটি রেখে দিন, শুধু Inactive করুন।')),
  x(/has already been delivered against this order|invoice already has a delivery|stock mode cannot be changed|delivered line keeps its product/i,
    'Goods on this invoice or order have already been delivered.', 'এই ইনভয়েস বা অর্ডারের মাল আগেই ডেলিভারি হয়ে গেছে।',
    F_SALEBACK),
  x(/This (invoice|sale) already has a delivery|has gone out or been cancelled/i,
    'Goods on this invoice have already gone out.', 'এই ইনভয়েসের মাল আগেই বের হয়ে গেছে।', F_SALEBACK),
  x(/(has|have) \d+ product\(s\)|\bproduct\(s\), so it cannot be deleted|is in use by a branch|core inventory system|designation is already assigned to an employee|Employees are in this (grade|department)|customer\(s\)\. Move them|room\(s\) or seat\(s\)|floor\(s\)\. Remove|booking\(s\) against it|rooms? (are|is) of this type|Delete blocked|cannot be (deleted|removed)|An item you removed is on a shipment|A cost is charged directly to an item you removed/i,
    'Other records still use this item, so it cannot be deleted or removed.',
    'অন্য রেকর্ড এখনো এটি ব্যবহার করছে, তাই মোছা বা সরানো যাবে না।',
    F_INUSE),
  x(/This (write-off|receipt|transfer|issue) is (already )?deleted|is deleted, so it cannot be changed|That entry is not this property.s, or is already deleted/i,
    'The record is already deleted.', 'রেকর্ডটি আগেই মুছে ফেলা হয়েছে।',
    fix('Nothing more to do. If it was deleted by mistake, ask the owner to restore it.', 'আর কিছু করার নেই। ভুলে মুছে থাকলে মালিককে ফিরিয়ে আনতে বলুন।')),
  x(/in the recycle bin/i,
    'The record is in the recycle bin.', 'রেকর্ডটি রিসাইকেল বিনে আছে।',
    fix('Restore it from the recycle bin first, then edit.', 'আগে রিসাইকেল বিন থেকে ফিরিয়ে আনুন, তারপর সম্পাদনা করুন।')),
  x(/Only an issue can be edited here|This action is not available for attendance|Only a (rejected|checked-out)/i,
    'This action is not allowed for this kind of record or this status.', 'এই ধরনের রেকর্ড বা এই অবস্থায় কাজটি অনুমোদিত নয়।',
    fix('Check the record type and status in the list, and use the right screen or action.', 'তালিকায় রেকর্ডের ধরন ও অবস্থা দেখে সঠিক স্ক্রিন বা কাজ ব্যবহার করুন।')),

  /* -- transfers, quotations, sales -------------------------------------- */
  x(/^This transfer (was cancelled|has already been reversed|cannot be received|is already deleted)|Only the (sending|destination) branch/i,
    'This branch transfer can no longer be received or reversed (or it is not this branch\'s to act on).',
    'এই শাখা-স্থানান্তরটি আর গ্রহণ বা রিভার্স করা যায় না (অথবা এটি এই শাখার করার কাজ নয়)।',
    fix('Check the transfer status in Inter-Branch Transfers. Only the sending branch reverses a whole transfer; only the receiving branch receives it.', 'Inter-Branch Transfers-এ স্থানান্তরের অবস্থা দেখুন। পুরো স্থানান্তর রিভার্স করে শুধু প্রেরক শাখা; গ্রহণ করে শুধু গ্রাহক শাখা।')),
  x(/quotation can no longer be revised|invoice was made from this quotation|Only a rejected or an expired quotation|changed while you were editing it/i,
    'The quotation has moved on, so this action is not allowed.', 'কোটেশনটি এগিয়ে গেছে, তাই এই কাজ অনুমোদিত নয়।',
    fix('Open the quotation again to see its current state. A quotation with an invoice made from it cannot be deleted.', 'কোটেশনটি আবার খুলে বর্তমান অবস্থা দেখুন। যার থেকে ইনভয়েস হয়েছে সেই কোটেশন মোছা যায় না।')),
  x(/This request can no longer be declined/i,
    'The request has already been dealt with.', 'অনুরোধটি আগেই নিষ্পত্তি হয়ে গেছে।',
    F_REFRESH),
  x(/This sale has already been cancelled|This sale has no voucher to cancel|price of this sale was moved to Advance|flat is already handed over|flat is sold|Units of this building are already handed over|already sold\/allocated|already been sold to|parking has already been sold|Everything on order .+ has already been purchased/i,
    'The sale, unit or order is already in a state that does not allow this.', 'বিক্রয়, ইউনিট বা অর্ডারটি এমন অবস্থায় আছে যে এই কাজ করা যায় না।',
    fix('Open the record and see who it was sold or handed to, or its status. Cancel or reverse that step first if it really must change.', 'রেকর্ডটি খুলে দেখুন কার কাছে বিক্রি বা হস্তান্তর হয়েছে বা কী অবস্থা। সত্যিই বদলাতে হলে আগে সেই ধাপ বাতিল বা রিভার্স করুন।')),
  x(/(An? )?order cannot reference itself/i,
    'An order cannot be linked to itself.', 'একটি অর্ডারকে নিজের সাথেই যুক্ত করা যায় না।',
    fix('Choose a different order to link to.', 'যুক্ত করার জন্য অন্য একটি অর্ডার নির্বাচন করুন।')),
  x(/cannot be negative/i,
    'A negative number is not accepted here.', 'এখানে ঋণাত্মক (মাইনাস) সংখ্যা চলে না।',
    fix('Enter zero or a positive number.', 'শূন্য বা ধনাত্মক সংখ্যা দিন।')),
  x(/discount cannot be more than the subtotal|TDS \/ VAT cannot be more than|installment cannot be more than the loan|Shipped qty of/i,
    'An amount is larger than it is allowed to be.', 'একটি অঙ্ক অনুমোদিত সীমার চেয়ে বেশি।',
    fix('Reduce that amount so it fits within the total, then save again.', 'অঙ্কটি কমিয়ে মোট অঙ্কের মধ্যে আনুন, তারপর আবার সংরক্ষণ করুন।')),
  x(/Give the discount as a percentage or as an amount, not both/i,
    'Discount was given both as a percentage and as an amount.', 'ছাড় শতাংশে ও টাকায় — দুইভাবেই দেওয়া হয়েছে।',
    fix('Fill only one of the two.', 'দুটোর একটিই পূরণ করুন।')),

  /* -- hotel -------------------------------------------------------------- */
  x(/booking .*(is )?already (checked out|cancelled|been)|That booking is already|booking has already checked out|has already left this stay|Somebody (dealt with|cancelled) this booking|That stay is closed|bill is settled and closed|bill is not closed|Every night this booking holds|That is the room the guest is already in|Nothing is outstanding on this booking|Nothing is charged on this stay|That stay never happened|walk-in sale/i,
    'The booking or bill is already in a state that does not allow this.', 'বুকিং বা বিল এমন অবস্থায় আছে যে এই কাজ করা যায় না।',
    fix('Open the booking and look at its status. A settled bill can only be printed; a manager can reopen it.', 'বুকিংটি খুলে তার অবস্থা দেখুন। নিষ্পত্তি হওয়া বিল শুধু প্রিন্ট করা যায়; ম্যানেজার চাইলে আবার খুলতে পারেন।')),
  x(/(room|bed|seat|building|hall|floor)s?\b.*(not on this property|switched off|let by the sitting|has no room|no beds set up|sold whole)|no beds set up|No (rooms|halls)|This is a seat|booking does not hold|This booking holds no room night|That room is not on this booking|Pick at least one room|room, bed or sitting|Say what is wrong with it|Say where this is going/i,
    'The room, bed or building chosen is not available for this (it is not on this property, or it is switched off).', 'নির্বাচিত রুম, বিছানা বা ভবনটি এই কাজের জন্য পাওয়া যাচ্ছে না (এটি এই প্রপার্টির নয়, অথবা বন্ধ করা আছে)।',
    fix('Choose from the list again. If the room is missing, set it up or switch it on in Hotel Setup.', 'তালিকা থেকে আবার নির্বাচন করুন। রুম না থাকলে Hotel Setup-এ তৈরি করুন বা চালু করুন।')),
  x(/no letters or numbers|category is missing/i,
    'The name or code is empty of real characters, or its category is missing.', 'নাম বা কোডে কোনো অক্ষর বা অঙ্ক নেই, অথবা এর ক্যাটেগরি দেওয়া নেই।',
    fix('Type a name or code with at least one letter or digit, and make sure a category is chosen.', 'অন্তত একটি অক্ষর বা অঙ্ক সহ নাম বা কোড দিন এবং ক্যাটেগরি নির্বাচন করা আছে কি না দেখুন।')),
  x(/^(That|This) (building|booking|room type|kit|run|entry|room|charge type|rate|receipt|asset|category|cheque|company|party|account|work|voucher|line|closing|reconciliation|referrer|person|layout|unit|employee|branch|is not|item|code|name)\b.*(not this (company|branch|property)|is not one|is not on|not on this|not one of|not yours|does not belong|not on your|not on the staff|has no letters|is missing)/i,
    'The record chosen belongs to another company, branch or property, or no longer exists.', 'নির্বাচিত রেকর্ডটি অন্য কোম্পানি, শাখা বা প্রপার্টির, অথবা আর নেই।',
    F_REFRESH),
  x(/does not belong to (this|your)|is not one of yours|not on this company|not on your customer list|None of those entries belong|One of the selected nominees|That branch (is not one|does not belong)|not this (branch|company|property)(.s|’s)/i,
    'The record chosen belongs to another company, branch or property, or no longer exists.', 'নির্বাচিত রেকর্ডটি অন্য কোম্পানি, শাখা বা প্রপার্টির, অথবা আর নেই।',
    F_REFRESH),

  /* -- assets, cheques, write-offs --------------------------------------- */
  x(/That work has been finished|That asset has already left the register/i,
    'The work or asset is already finished and in the books, so it is locked.', 'কাজ বা সম্পদটি শেষ হয়ে হিসাবে ঢুকে গেছে, তাই বদলানো যায় না।',
    fix('Record a new entry (a new work or an adjustment) instead of changing the old one.', 'পুরনোটি না বদলে নতুন এন্ট্রি (নতুন কাজ বা সমন্বয়) করুন।')),
  x(/cheque (has been returned|was returned|has a reversal)|Cheque update is only allowed for CHEQUE|Whose cheque is it/i,
    'The cheque cannot be changed in its current state.', 'চেকটি বর্তমান অবস্থায় বদলানো যায় না।',
    fix('A returned cheque stays on the register. Enter the fresh cheque as a new cheque.', 'ফেরত আসা চেক রেজিস্টারেই থাকে। নতুন চেকটি আলাদা চেক হিসেবে এন্ট্রি করুন।')),
  x(/booking can be cancelled|checked out cannot be cancelled|It is already out|Take it back|Nothing is out to take back|Nothing new to remove/i,
    'It is already in that state, so there is nothing to do.', 'এটি আগেই ওই অবস্থায় আছে, তাই করার কিছু নেই।',
    F_REFRESH),


  /* -- more sentences found in the survey group B ------------------------- */
  x(/can't be empty/i,
    'A required field was left empty.', 'একটি দরকারি ঘর ফাঁকা রাখা হয়েছে।',
    fix('Fill in the fields the message names, then save again.', 'বার্তায় যে ঘরগুলোর নাম আছে সেগুলো পূরণ করে আবার সংরক্ষণ করুন।')),
  x(/^There are \d+ (flats|units) associated|flats associated with this building|units associated with this flat/i,
    'Flats or units are still linked to this, so it cannot be deleted.', 'এর সাথে ফ্ল্যাট বা ইউনিট এখনো যুক্ত, তাই মোছা যাবে না।',
    fix('Remove those flats or units first, then delete.', 'আগে ওই ফ্ল্যাট বা ইউনিটগুলো সরান, তারপর মুছুন।')),
  x(/^Product code .+ is already in use|Product code $/i,
    'Another product already uses this code.', 'এই কোড অন্য একটি পণ্যে আগেই ব্যবহার হচ্ছে।',
    fix('Give this product a different code, or open the existing product.', 'এই পণ্যে আলাদা কোড দিন, অথবা আগের পণ্যটি খুলুন।')),
  x(/quantity cannot be less than the .+ already shipped|Shipped qty|not on this purchase order|does not belong to this file|shipment does not belong/i,
    'The quantity or item does not agree with what is already shipped or ordered.', 'পরিমাণ বা আইটেমটি আগে যা শিপমেন্ট বা অর্ডার হয়েছে তার সাথে মেলে না।',
    fix('Correct the quantity (it cannot be below what has shipped) or choose an item that is on the order.', 'পরিমাণ ঠিক করুন (যা শিপ হয়েছে তার কম হবে না), অথবা অর্ডারে আছে এমন আইটেম নির্বাচন করুন।')),
  x(/no opening (stock voucher|balance) to delete|template has no lines|This branch is inactive|voucher type does not exist|Loan entry reference is missing|No handover letter|Nobody has been checked in|no-show is dated|set up for one product per order|not a Company Scheme invoice|not a Company Scheme/i,
    'The record needed for this action is missing or not in the right state.', 'এই কাজের জন্য দরকারি রেকর্ড নেই, অথবা সঠিক অবস্থায় নেই।',
    fix('Check that the record exists and is in the state the message describes, then try again.', 'রেকর্ডটি আছে কি না এবং বার্তায় বলা অবস্থায় আছে কি না দেখে আবার চেষ্টা করুন।')),
  x(/is not restored|One of the IMEIs is no longer open|is an inter-branch receipt|cancelled delivery or a reversed credit note/i,
    'This kind of voucher is not brought back by a restore.', 'এই ধরনের ভাউচার রিস্টোর করলে ফিরে আসে না।',
    fix('Make it again from the screen the message names (Inter-Branch Transfers or Delivery).', 'বার্তায় যে স্ক্রিনের নাম আছে (Inter-Branch Transfers বা Delivery) সেখান থেকে নতুন করে করুন।')),
  x(/not one of this company.s expense items|is sold whole|kit line is not/i,
    'The item or room chosen cannot be used here.', 'নির্বাচিত আইটেম বা রুম এখানে ব্যবহার করা যায় না।',
    F_PICK),
  x(/^That booking was\b/i,
    'The booking is in a state that does not allow this.', 'বুকিংটি এমন অবস্থায় যে এই কাজ করা যায় না।',
    fix('Open the booking and look at its status.', 'বুকিংটি খুলে তার অবস্থা দেখুন।')),

  /* -- reasons and picks -------------------------------------------------- */
  x(/^(Say|Write|Pick a reason|What does|Name the|Pick the bank|Pick at least|Please choose|Choose|Please enter|Enter|Give|Send the|Tick at least|How many|This reason has to say|Whose cheque|One mobile number|A corporate booking has to name|A scheme needs|Please add|Please provide|Please enter the valid)/i,
    'Something needed was left empty or not chosen.', 'দরকারি কিছু ফাঁকা বা নির্বাচন করা হয়নি।',
    fix('Fill in or choose what the message asks for, then save again.', 'বার্তায় যা চাওয়া হয়েছে তা পূরণ বা নির্বাচন করে আবার সংরক্ষণ করুন।')),

  /* -- server / database not updated ------------------------------------- */
  x(/server has not (been updated|run)|not (been )?(set up|installed) on this database yet|Run the patch command|Run php artisan|missing the product code column|not supported by this database schema|table is not ready|Please run the (print template|challan driver) patch|language schema/i,
    'The software on the server is older than this screen, so it cannot do this yet.', 'সার্ভারের সফটওয়্যার এই স্ক্রিনের চেয়ে পুরনো, তাই কাজটি এখনো করা যাচ্ছে না।',
    F_PATCH),

  /* -- nothing to do / unknown ------------------------------------------- */
  x(/^(Nothing to save|No changes were made|There are no rows|The count agrees|No document has been attached)/i,
    'There was nothing to save or change.', 'সংরক্ষণ বা বদলানোর মতো কিছু ছিল না।',
    fix('Make a change, or add the missing rows, then save.', 'কিছু বদলান বা বাদ পড়া সারি যোগ করে সংরক্ষণ করুন।')),
  x(/^Unknown |You (try|are trying) to|illigal operation|Unknown document type/i,
    'The request was not recognised, usually because the page is out of date.', 'অনুরোধটি চেনা যায়নি — সাধারণত পেজ পুরনো হয়ে গেলে এমন হয়।',
    fix('Reload the page (Ctrl+F5) and try again. If it repeats, press "Report to owner".', 'পেজ রিলোড (Ctrl+F5) করে আবার চেষ্টা করুন। বারবার হলে "মালিককে জানান" চাপুন।')),
  x(/^That is not one of this company|That (kit|layout) is too large|That unit is not one this company uses|has to be its own/i,
    'The item chosen is not on this company\'s list.', 'নির্বাচিত বিষয়টি এই কোম্পানির তালিকায় নেই।',
    F_REFRESH),

  /* -- failures with the cause hidden ------------------------------------ */
  x(/^(Something went wrong|Call administrator|Transaction (F|f)ailed|The request could not be completed|.* (creation )?failed|Failed to|Could not|.* could not be (saved|read|completed)|This row could not be saved|Order not created|Photo could not be saved|Signature could not be saved|The file is no longer on the server|The (brand list|file|import))/i,
    'The server could not finish the request, and it did not say why.', 'সার্ভার কাজটি শেষ করতে পারেনি, আর কারণও জানায়নি।',
    F_RETRY),
];

export const DEFAULT_UNKNOWN: Say = {
  en: 'The cause is not known to this screen.',
  bn: 'এই স্ক্রিন কারণটি জানে না।',
};

/* -- matching ------------------------------------------------------------ */

/** The server's sentence with quotes, spaces and PHP escapes made uniform. */
export const normaliseMessage = (message: string): string =>
  String(message ?? '')
    .replace(/[‘’]/g, "'")
    .replace(/\\/g, '')
    .replace(/\s+/g, ' ')
    .trim();

/** The explanation for a refusal sentence, or null when it is not catalogued. */
export const explainRefusal = (message: string): Explanation | null => {
  const text = normaliseMessage(message);

  if (!text) return null;

  const hit = RULES.find((rule) => rule.re.test(text));

  return hit ? hit.ex : null;
};

/** The index of the rule that matched, for tests. */
export const ruleIndex = (message: string): number =>
  RULES.findIndex((rule) => rule.re.test(normaliseMessage(message)));
