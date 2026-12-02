import type { Language } from '../types';

export const translations: Record<
  Language,
  {
    brandTitle: string;
    brandSub: string;
    tabs: {
      operations: string;
      catalog: string;
      users: string;
      bot: string;
    };
    botPower: {
      on: string;
      off: string;
      active: string;
      paused: string;
      unlinked: string;
    };
    auth: {
      setupTitle: string;
      setupSubtitle: string;
      loginTitle: string;
      loginSubtitle: string;
      envHint: string;
      passcodeLabel: string;
      confirmLabel: string;
      passcodePlaceholder: string;
      confirmPlaceholder: string;
      setupBtn: string;
      loginBtn: string;
      minLengthErr: string;
      mismatchErr: string;
      signOut: string;
      checking: string;
    };
    kpi: {
      pendingOrders: string;
      pendingDeposits: string;
      completedSales: string;
      totalUsers: string;
      ordersSuffix: string;
      requestsSuffix: string;
      completedSuffix: string;
      registeredSuffix: string;
    };
    operations: {
      ordersTitle: string;
      depositsTitle: string;
      searchOrders: string;
      searchDeposits: string;
      all: string;
      pending: string;
      completed: string;
      refunded: string;
      approved: string;
      rejected: string;
      noOrders: string;
      noDeposits: string;
      completeBtn: string;
      refundBtn: string;
      approveBtn: string;
      rejectBtn: string;
      copyUid: string;
      copyTrx: string;
      copied: string;
      notePlaceholder: string;
      confirmNote: string;
      cancel: string;
      cols: {
        orderId: string;
        user: string;
        package: string;
        uid: string;
        amount: string;
        status: string;
        actions: string;
        depositId: string;
        method: string;
        trxId: string;
        sender: string;
      };
      alertBannerUnset: string;
      alertBannerBtn: string;
    };
    catalog: {
      packagesTitle: string;
      packagesSubtitle: string;
      addPackageTitle: string;
      pkgName: string;
      pkgPrice: string;
      pkgOrder: string;
      addPkgBtn: string;
      save: string;
      edit: string;
      delete: string;
      activeLabel: string;
      inactiveLabel: string;
      paymentsTitle: string;
      paymentsSubtitle: string;
      addPaymentTitle: string;
      methodName: string;
      accountNumber: string;
      accountType: string;
      minAmount: string;
      instructions: string;
      addMethodBtn: string;
    };
    users: {
      usersTitle: string;
      usersSubtitle: string;
      searchUsers: string;
      noUsers: string;
      balanceCol: string;
      depositedCol: string;
      spentCol: string;
      adjustCol: string;
      amountPlaceholder: string;
      reasonPlaceholder: string;
      addBalBtn: string;
      deductBalBtn: string;
      broadcastTitle: string;
      broadcastSubtitle: string;
      broadcastPlaceholder: string;
      sendBroadcast: string;
      broadcastSent: string;
    };
    bot: {
      controlTitle: string;
      controlSubtitle: string;
      tokenLabel: string;
      tokenPlaceholder: string;
      connectBtn: string;
      disconnectBtn: string;
      turnOnBtn: string;
      turnOffBtn: string;
      openBot: string;
      connectedAs: string;
      notConnected: string;
      commandsTitle: string;
      activityTitle: string;
      noActivity: string;
      tokenHelp: string;
      alertTitle: string;
      alertSubtitle: string;
      alertChatIdLabel: string;
      alertChatIdPlaceholder: string;
      alertEnableLabel: string;
      alertSaveBtn: string;
      alertSaved: string;
      alertMyIdHint: string;
    };
    common: {
      refresh: string;
      loading: string;
    };
  }
> = {
  bn: {
    brandTitle: 'FF TopUp Admin',
    brandSub: 'ফ্রি ফায়ার ডায়মন্ড বট কন্ট্রোল',
    tabs: {
      operations: 'অর্ডার ও ডিপোজিট',
      catalog: 'প্যাকেজ ও পেমেন্ট',
      users: 'ইউজার ও ব্রডকাস্ট',
      bot: 'টেলিগ্রাম বট',
    },
    botPower: {
      on: 'বট ON',
      off: 'বট OFF',
      active: 'চালু',
      paused: 'বন্ধ',
      unlinked: 'সংযুক্ত নয়',
    },
    auth: {
      setupTitle: 'এডমিন পাসকোড সেটআপ করুন',
      setupSubtitle:
        'প্রথমবার এডমিন প্যানেল সুরক্ষিত করতে আপনার ব্যক্তিগত পাসকোড তৈরি করুন।',
      loginTitle: 'এডমিন প্যানেল লগইন',
      loginSubtitle:
        'অর্ডার, ডিপোজিট এবং বট নিয়ন্ত্রণ করতে আপনার এডমিন পাসকোড দিন।',
      envHint: 'সার্ভারের ADMIN_PASSCODE এনভায়রনমেন্ট ভেরিয়েবল দিয়ে লগইন সক্রিয়।',
      passcodeLabel: 'এডমিন পাসকোড',
      confirmLabel: 'পাসকোড নিশ্চিত করুন',
      passcodePlaceholder: 'কমপক্ষে ৪ অক্ষরের পাসকোড',
      confirmPlaceholder: 'পাসকোড আবার লিখুন',
      setupBtn: 'পাসকোড সেট করুন ও প্রবেশ করুন',
      loginBtn: 'লগইন করুন',
      minLengthErr: 'পাসকোড কমপক্ষে ৪ অক্ষরের হতে হবে।',
      mismatchErr: 'দুইটি পাসকোড মিলছে না।',
      signOut: 'লগআউট',
      checking: 'সেশন যাচাই হচ্ছে...',
    },
    kpi: {
      pendingOrders: 'পেন্ডিং অর্ডার',
      pendingDeposits: 'পেন্ডিং ডিপোজিট',
      completedSales: 'মোট সম্পন্ন বিক্রি',
      totalUsers: 'মোট বট ইউজার',
      ordersSuffix: 'টি অর্ডার অপেক্ষমান',
      requestsSuffix: 'টি রিকোয়েস্ট পেন্ডিং',
      completedSuffix: 'টি ডেলিভারি সম্পন্ন',
      registeredSuffix: 'জন রেজিস্টার্ড',
    },
    operations: {
      ordersTitle: 'ডায়মন্ড টপআপ অর্ডার',
      depositsTitle: 'ব্যালেন্স ডিপোজিট রিকোয়েস্ট',
      searchOrders: 'অর্ডার কোড, UID বা ইউজার খুঁজুন...',
      searchDeposits: 'ডিপোজিট কোড, TrxID বা নাম্বার খুঁজুন...',
      all: 'সবগুলো',
      pending: 'পেন্ডিং',
      completed: 'সম্পন্ন',
      refunded: 'রিফান্ড',
      approved: 'অনুমোদিত',
      rejected: 'বাতিল',
      noOrders: 'কোনো টপআপ অর্ডার পাওয়া যায়নি।',
      noDeposits: 'কোনো ডিপোজিট রিকোয়েস্ট পাওয়া যায়নি।',
      completeBtn: 'সম্পন্ন',
      refundBtn: 'রিফান্ড',
      approveBtn: 'অনুমোদন',
      rejectBtn: 'বাতিল',
      copyUid: 'UID কপি',
      copyTrx: 'TrxID কপি',
      copied: 'কপি হয়েছে',
      notePlaceholder: 'ঐচ্ছিক নোট / কারণ লিখুন...',
      confirmNote: 'নিশ্চিত করুন',
      cancel: 'বাতিল',
      cols: {
        orderId: 'অর্ডার কোড',
        user: 'ইউজার',
        package: 'প্যাকেজ',
        uid: 'প্লেয়ার UID',
        amount: 'মূল্য',
        status: 'অবস্থা',
        actions: 'অ্যাকশন',
        depositId: 'ডিপোজিট কোড',
        method: 'মাধ্যম',
        trxId: 'Transaction ID (TrxID)',
        sender: 'সেন্ডার নাম্বার',
      },
      alertBannerUnset:
        'ডিপোজিটের TrxID ও অর্ডারের Player UID সরাসরি আপনার টেলিগ্রামে পেতে এডমিন অ্যালার্ট চালু করুন।',
      alertBannerBtn: 'অ্যালার্ট সেটআপ',
    },
    catalog: {
      packagesTitle: 'ফ্রি ফায়ার ডায়মন্ড প্যাকেজ',
      packagesSubtitle:
        'এখানে প্যাকেজ যোগ, দাম পরিবর্তন বা বন্ধ করলে বটের ২-কলাম লিস্টে সাথে সাথে আপডেট হবে।',
      addPackageTitle: 'নতুন প্যাকেজ যোগ করুন',
      pkgName: 'প্যাকেজের নাম (যেমন: 25 Diamonds)',
      pkgPrice: 'দাম (৳)',
      pkgOrder: 'ক্রম',
      addPkgBtn: 'প্যাকেজ যোগ করুন',
      save: 'সেভ',
      edit: 'এডিট',
      delete: 'মুছুন',
      activeLabel: 'চালু',
      inactiveLabel: 'বন্ধ',
      paymentsTitle: 'ডিপোজিট পেমেন্ট নাম্বার',
      paymentsSubtitle:
        'বিকাশ, নগদ, রকেট বা অন্য পেমেন্ট নাম্বার ও নির্দেশনা আপডেট করুন।',
      addPaymentTitle: 'নতুন পেমেন্ট মাধ্যম যোগ করুন',
      methodName: 'মাধ্যম (যেমন: bKash)',
      accountNumber: 'একাউন্ট নাম্বার',
      accountType: 'ধরন (Personal / Agent)',
      minAmount: 'সর্বনিম্ন (৳)',
      instructions: 'ইউজার নির্দেশনা',
      addMethodBtn: 'মাধ্যম যোগ করুন',
    },
    users: {
      usersTitle: 'বট ইউজার ও ওয়ালেট ব্যালেন্স',
      usersSubtitle:
        'যেকোনো ইউজারের ব্যালেন্স সরাসরি যোগ বা কাটতে পারবেন (বটে নোটিফিকেশন যাবে)।',
      searchUsers: 'নাম, @ইউজারনেম বা Telegram ID খুঁজুন...',
      noUsers: 'এখনো কোনো ইউজার বট ব্যবহার করেনি।',
      balanceCol: 'ব্যালেন্স',
      depositedCol: 'মোট ডিপোজিট',
      spentCol: 'মোট খরচ',
      adjustCol: 'ব্যালেন্স নিয়ন্ত্রণ',
      amountPlaceholder: 'টাকা',
      reasonPlaceholder: 'কারণ (ঐচ্ছিক)',
      addBalBtn: '+ যোগ',
      deductBalBtn: '- কাটুন',
      broadcastTitle: 'সব ইউজারকে ঘোষণা পাঠান',
      broadcastSubtitle:
        'অফার, ডায়মন্ড স্টক বা মেইনটেনেন্স মেসেজ এক ক্লিকে সব টেলিগ্রাম ইউজারের কাছে পাঠান।',
      broadcastPlaceholder:
        'যেমন: এখন থেকে সব ডায়মন্ড প্যাকেজে ২ মিনিটে অটো ডেলিভারি চালু রয়েছে!',
      sendBroadcast: 'ব্রডকাস্ট পাঠান',
      broadcastSent: 'পাঠানো হয়েছে',
    },
    bot: {
      controlTitle: 'টেলিগ্রাম বট সংযোগ ও ON/OFF',
      controlSubtitle:
        'BotFather থেকে পাওয়া বট টোকেন এখানে যুক্ত করুন এবং এক ক্লিকে বট চালু বা বন্ধ রাখুন।',
      tokenLabel: 'Telegram Bot Token',
      tokenPlaceholder: '1234567890:AA... আপনার বট টোকেন দিন',
      connectBtn: 'বট যুক্ত ও চালু করুন',
      disconnectBtn: 'টোকেন পরিবর্তন / সংযোগ বিচ্ছিন্ন',
      turnOnBtn: 'বট ON করুন',
      turnOffBtn: 'বট OFF করুন',
      openBot: 'টেলিগ্রামে বট খুলুন',
      connectedAs: 'সংযুক্ত বট',
      notConnected: 'কোনো বট সংযুক্ত নেই',
      commandsTitle: 'বট কমান্ডসমূহ',
      activityTitle: 'লাইভ বট অ্যাক্টিভিটি লগ',
      noActivity: 'এখনো কোনো অ্যাক্টিভিটি রেকর্ড হয়নি।',
      tokenHelp:
        'টোকেন সরাসরি সার্ভারে থাকে; স্থায়ীভাবে অটো-স্টার্ট করতে Settings > Secrets-এ TELEGRAM_BOT_TOKEN সেট করতে পারেন।',
      alertTitle: 'এডমিন টেলিগ্রাম অ্যালার্ট (TrxID ও অর্ডার UID)',
      alertSubtitle:
        'ইউজার ডিপোজিট করলে TrxID এবং অর্ডার করলে Player UID সাথে সাথে আপনার টেলিগ্রামে যাবে।',
      alertChatIdLabel: 'আপনার Telegram Chat ID',
      alertChatIdPlaceholder: 'যেমন: 123456789 (বটে /myid লিখে জানুন)',
      alertEnableLabel: 'নতুন TrxID ও অর্ডার UID অ্যালার্ট চালু রাখুন',
      alertSaveBtn: 'অ্যালার্ট সেভ করুন',
      alertSaved: 'অ্যালার্ট সেটিংস সেভ হয়েছে',
      alertMyIdHint:
        'আপনার নিজের টেলিগ্রাম আইডি পেতে বটে /myid মেসেজ পাঠান এবং পাওয়া নাম্বারটি এখানে বসান।',
    },
    common: {
      refresh: 'রিফ্রেশ',
      loading: 'লোড হচ্ছে...',
    },
  },
  en: {
    brandTitle: 'FF TopUp Admin',
    brandSub: 'Free Fire Diamond Bot Console',
    tabs: {
      operations: 'Orders & Deposits',
      catalog: 'Packages & Pay',
      users: 'Users & Broadcast',
      bot: 'Telegram Bot',
    },
    botPower: {
      on: 'Bot ON',
      off: 'Bot OFF',
      active: 'Running',
      paused: 'Paused',
      unlinked: 'Unlinked',
    },
    auth: {
      setupTitle: 'Set Admin Passcode',
      setupSubtitle:
        'Create your admin passcode to protect top-up orders, deposits, and bot settings.',
      loginTitle: 'Admin Panel Login',
      loginSubtitle:
        'Enter your admin passcode to manage orders, wallet deposits, and the bot.',
      envHint: 'Protected via ADMIN_PASSCODE environment variable.',
      passcodeLabel: 'Admin Passcode',
      confirmLabel: 'Confirm Passcode',
      passcodePlaceholder: 'Minimum 4 characters',
      confirmPlaceholder: 'Re-enter passcode',
      setupBtn: 'Save Passcode & Enter',
      loginBtn: 'Sign In',
      minLengthErr: 'Passcode must be at least 4 characters.',
      mismatchErr: 'Passcodes do not match.',
      signOut: 'Sign Out',
      checking: 'Checking session...',
    },
    kpi: {
      pendingOrders: 'Pending Orders',
      pendingDeposits: 'Pending Deposits',
      completedSales: 'Completed Sales',
      totalUsers: 'Total Bot Users',
      ordersSuffix: 'awaiting delivery',
      requestsSuffix: 'awaiting review',
      completedSuffix: 'orders fulfilled',
      registeredSuffix: 'registered users',
    },
    operations: {
      ordersTitle: 'Diamond Top-Up Orders',
      depositsTitle: 'Deposit Requests',
      searchOrders: 'Search order code, Player UID, or user...',
      searchDeposits: 'Search deposit code, TrxID, or sender...',
      all: 'All',
      pending: 'Pending',
      completed: 'Completed',
      refunded: 'Refunded',
      approved: 'Approved',
      rejected: 'Rejected',
      noOrders: 'No top-up orders found.',
      noDeposits: 'No deposit requests found.',
      completeBtn: 'Complete',
      refundBtn: 'Refund',
      approveBtn: 'Approve',
      rejectBtn: 'Reject',
      copyUid: 'Copy UID',
      copyTrx: 'Copy TrxID',
      copied: 'Copied',
      notePlaceholder: 'Optional note or reason...',
      confirmNote: 'Confirm',
      cancel: 'Cancel',
      cols: {
        orderId: 'Order Code',
        user: 'User',
        package: 'Package',
        uid: 'Player UID',
        amount: 'Price',
        status: 'Status',
        actions: 'Actions',
        depositId: 'Deposit Code',
        method: 'Method',
        trxId: 'Transaction ID (TrxID)',
        sender: 'Sender Number',
      },
      alertBannerUnset:
        'Enable Admin Telegram Alerts to receive every deposit TrxID and order Player UID directly on Telegram.',
      alertBannerBtn: 'Configure Alerts',
    },
    catalog: {
      packagesTitle: 'Free Fire Diamond Packages',
      packagesSubtitle:
        'Changes to package names, prices, or active status sync live to the Telegram bot 2-column grid.',
      addPackageTitle: 'Add New Package',
      pkgName: 'Package name (e.g. 25 Diamonds)',
      pkgPrice: 'Price (৳)',
      pkgOrder: 'Order',
      addPkgBtn: 'Add Package',
      save: 'Save',
      edit: 'Edit',
      delete: 'Delete',
      activeLabel: 'Active',
      inactiveLabel: 'Off',
      paymentsTitle: 'Deposit Payment Numbers',
      paymentsSubtitle:
        'Update bKash and Nagad numbers, minimum amounts, and deposit instructions.',
      addPaymentTitle: 'Add Payment Method',
      methodName: 'Method (e.g. bKash)',
      accountNumber: 'Account Number',
      accountType: 'Type (Personal / Agent)',
      minAmount: 'Min (৳)',
      instructions: 'User Instructions',
      addMethodBtn: 'Add Method',
    },
    users: {
      usersTitle: 'Bot Users & Wallet Balances',
      usersSubtitle:
        'Manually credit or deduct any user wallet balance with instant Telegram notification.',
      searchUsers: 'Search name, @username, or Telegram ID...',
      noUsers: 'No users have started the bot yet.',
      balanceCol: 'Balance',
      depositedCol: 'Deposited',
      spentCol: 'Spent',
      adjustCol: 'Adjust Balance',
      amountPlaceholder: 'Amount',
      reasonPlaceholder: 'Note (optional)',
      addBalBtn: '+ Add',
      deductBalBtn: '- Deduct',
      broadcastTitle: 'Broadcast Announcement',
      broadcastSubtitle:
        'Send promos, stock notices, or updates to all registered Telegram bot users.',
      broadcastPlaceholder:
        'Write announcement text to send to all bot users...',
      sendBroadcast: 'Send Broadcast',
      broadcastSent: 'Delivered',
    },
    bot: {
      controlTitle: 'Telegram Bot Connection & ON/OFF',
      controlSubtitle:
        'Connect your BotFather token and toggle the live polling engine ON or OFF anytime.',
      tokenLabel: 'Telegram Bot Token',
      tokenPlaceholder: 'Paste your Telegram bot token from @BotFather',
      connectBtn: 'Connect & Turn ON',
      disconnectBtn: 'Change Token / Disconnect',
      turnOnBtn: 'Turn Bot ON',
      turnOffBtn: 'Turn Bot OFF',
      openBot: 'Open in Telegram',
      connectedAs: 'Connected Bot',
      notConnected: 'No bot connected',
      commandsTitle: 'Registered Slash Commands',
      activityTitle: 'Live Bot Activity Feed',
      noActivity: 'No bot events recorded yet.',
      tokenHelp:
        'Tokens stay strictly on the server. Set TELEGRAM_BOT_TOKEN in Settings > Secrets for auto-connect on boot.',
      alertTitle: 'Admin Telegram Alerts (TrxID & Order UID)',
      alertSubtitle:
        'Receive instant Telegram messages with deposit TrxIDs and Free Fire order UIDs.',
      alertChatIdLabel: 'Admin Telegram Chat ID',
      alertChatIdPlaceholder: 'e.g. 123456789 (send /myid to your bot)',
      alertEnableLabel: 'Enable instant TrxID & Order UID alerts',
      alertSaveBtn: 'Save Alert Settings',
      alertSaved: 'Alert settings saved',
      alertMyIdHint:
        'Send /myid to your bot in Telegram to get your numeric Chat ID and paste it above.',
    },
    common: {
      refresh: 'Refresh',
      loading: 'Loading...',
    },
  },
};
