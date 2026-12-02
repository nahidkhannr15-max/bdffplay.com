import {
  createDepositRequest,
  createTopupOrderAtomic,
  db,
  getAdminNotificationConfig,
  getPackageById,
  getPaymentMethodById,
  getUserById,
  listActivePackages,
  listActivePaymentMethods,
  listUserOrders,
  resolveDepositAtomic,
  resolveOrderAtomic,
  upsertTelegramUser,
} from './db.ts';

type UserSessionState =
  | { step: 'idle' }
  | { step: 'awaiting_uid'; packageId: number }
  | { step: 'awaiting_deposit_amount'; methodId: number }
  | { step: 'awaiting_deposit_sender'; methodId: number; amount: number }
  | {
      step: 'awaiting_deposit_trx';
      methodId: number;
      amount: number;
      senderNumber: string;
    };

export interface BotActivityEntry {
  id: string;
  timestamp: string;
  userLabel: string;
  action: string;
  detail: string;
}

interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    from?: {
      id: number;
      first_name?: string;
      username?: string;
    };
    chat: {
      id: number;
      type: string;
      title?: string;
      first_name?: string;
      username?: string;
    };
    text?: string;
  };
  callback_query?: {
    id: string;
    from: {
      id: number;
      first_name?: string;
      username?: string;
    };
    message?: {
      message_id: number;
      chat: {
        id: number;
      };
    };
    data?: string;
  };
}

const MAIN_REPLY_KEYBOARD = {
  keyboard: [
    [
      { text: '💎 ফ্রি ফায়ার ডায়মন্ড (টপআপ)' },
      { text: '💰 ডিপোজিট করুন' },
    ],
    [{ text: '👤 আমার একাউন্ট' }, { text: '📦 আমার অর্ডার' }],
    [{ text: '📞 সাপোর্ট ও নিয়ম' }],
  ],
  resize_keyboard: true,
};

class TopupTelegramBotManager {
  private token: string | null = null;
  private botUsername: string | null = null;
  private botFirstName: string | null = null;
  private isPolling = false;
  private offset = 0;
  private abortController: AbortController | null = null;
  private lastError: string | null = null;

  private sessions = new Map<number, UserSessionState>();
  private activityLog: BotActivityEntry[] = [];

  private addActivity(userLabel: string, action: string, detail: string) {
    this.activityLog.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      userLabel,
      action,
      detail: detail.slice(0, 140),
    });
    if (this.activityLog.length > 50) {
      this.activityLog.length = 50;
    }
  }

  private async tgCall<T>(
    method: string,
    body?: Record<string, unknown>,
    tokenOverride?: string,
    signal?: AbortSignal
  ): Promise<T> {
    const activeToken = tokenOverride ?? this.token;
    if (!activeToken) {
      throw new Error('Telegram bot is not connected.');
    }
    const res = await fetch(
      `https://api.telegram.org/bot${activeToken}/${method}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal,
      }
    );
    const json = (await res.json()) as {
      ok: boolean;
      result?: T;
      description?: string;
    };
    if (!res.ok || !json.ok || json.result === undefined) {
      throw new Error(json.description || `Telegram API error (${method})`);
    }
    return json.result;
  }

  async connect(rawToken: string): Promise<{
    botUsername: string;
    botFirstName: string;
  }> {
    const cleanToken = rawToken.trim();
    if (!/^\d{6,}:[A-Za-z0-9_-]{20,}$/.test(cleanToken)) {
      throw new Error('Invalid Telegram Bot token format.');
    }

    const me = await this.tgCall<{
      id: number;
      is_bot: boolean;
      first_name: string;
      username: string;
    }>('getMe', undefined, cleanToken);

    await this.disconnect();

    this.token = cleanToken;
    this.botUsername = me.username;
    this.botFirstName = me.first_name;
    this.lastError = null;

    await this.tgCall('deleteWebhook', { drop_pending_updates: false }).catch(
      () => undefined
    );

    await this.tgCall('setMyCommands', {
      commands: [
        { command: 'start', description: 'মূল মেনু ও ব্যালেন্স দেখুন' },
        { command: 'topup', description: 'ফ্রি ফায়ার ডায়মন্ড টপআপ' },
        { command: 'deposit', description: 'ব্যালেন্স ডিপোজিট করুন' },
        { command: 'balance', description: 'আমার একাউন্ট ও ব্যালেন্স' },
        { command: 'orders', description: 'আমার অর্ডারসমূহ' },
        { command: 'myid', description: 'আমার Telegram Chat ID দেখুন' },
      ],
    }).catch(() => undefined);

    this.startPolling();
    this.addActivity(
      `@${me.username}`,
      'Bot ON',
      'Polling started and top-up commands registered'
    );

    return {
      botUsername: me.username,
      botFirstName: me.first_name,
    };
  }

  async turnOn(): Promise<{ botUsername: string; botFirstName: string }> {
    const activeToken =
      this.token ?? process.env.TELEGRAM_BOT_TOKEN?.trim() ?? null;
    if (!activeToken) {
      throw new Error('No Telegram Bot Token saved. Please enter a token first.');
    }
    if (this.token && this.botUsername && this.isPolling) {
      return {
        botUsername: this.botUsername,
        botFirstName: this.botFirstName || this.botUsername,
      };
    }
    if (this.token && this.botUsername && !this.isPolling) {
      this.lastError = null;
      this.startPolling();
      this.addActivity(`@${this.botUsername}`, 'Bot ON', 'Polling resumed');
      return {
        botUsername: this.botUsername,
        botFirstName: this.botFirstName || this.botUsername,
      };
    }
    return this.connect(activeToken);
  }

  async turnOff(): Promise<void> {
    this.isPolling = false;
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    if (this.botUsername) {
      this.addActivity(`@${this.botUsername}`, 'Bot OFF', 'Paused by admin');
    }
  }

  async disconnect(): Promise<void> {
    this.isPolling = false;
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    if (this.botUsername) {
      this.addActivity(`@${this.botUsername}`, 'Bot Unlinked', 'Token cleared');
    }
    this.token = null;
    this.botUsername = null;
    this.botFirstName = null;
  }

  getStatus() {
    const hasEnvToken = Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim());
    return {
      hasToken: Boolean(this.token || hasEnvToken),
      connected: Boolean(this.token && this.botUsername),
      pollingActive: this.isPolling,
      botUsername: this.botUsername,
      botFirstName: this.botFirstName,
      lastError: this.lastError,
      activityLog: this.activityLog,
    };
  }

  async notifyUser(telegramId: number, text: string): Promise<boolean> {
    if (!this.token) return false;
    try {
      await this.tgCall('sendMessage', {
        chat_id: telegramId,
        text,
        parse_mode: 'Markdown',
      });
      return true;
    } catch {
      return false;
    }
  }

  async notifyAdmin(
    text: string,
    replyMarkup?: Record<string, unknown>
  ): Promise<boolean> {
    if (!this.token) return false;
    const cfg = getAdminNotificationConfig();
    if (!cfg.enabled || !cfg.chatId) return false;
    try {
      await this.tgCall('sendMessage', {
        chat_id: Number(cfg.chatId),
        text,
        parse_mode: 'Markdown',
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      });
      return true;
    } catch {
      return false;
    }
  }

  async broadcastToAllUsers(
    messageText: string
  ): Promise<{ sent: number; failed: number }> {
    if (!this.token) {
      throw new Error('Telegram bot is not connected.');
    }
    const rows = db
      .prepare('SELECT telegram_id FROM users')
      .all() as Array<{ telegram_id: number }>;

    let sent = 0;
    let failed = 0;
    for (const row of rows) {
      const ok = await this.notifyUser(
        row.telegram_id,
        `📢 *এডমিন ঘোষণা:*\n\n${messageText}`
      );
      if (ok) sent++;
      else failed++;
      await new Promise((r) => setTimeout(r, 40));
    }
    this.addActivity(
      'Broadcast',
      'Announcement Sent',
      `Delivered to ${sent} users (${failed} failed)`
    );
    return { sent, failed };
  }

  private startPolling() {
    if (this.isPolling || !this.token) return;
    this.isPolling = true;
    void this.pollLoop();
  }

  private async pollLoop() {
    while (this.isPolling && this.token) {
      const controller = new AbortController();
      this.abortController = controller;
      try {
        const updates = await this.tgCall<TelegramUpdate[]>(
          'getUpdates',
          {
            offset: this.offset,
            timeout: 25,
            allowed_updates: ['message', 'callback_query'],
          },
          undefined,
          controller.signal
        );

        this.lastError = null;
        for (const update of updates) {
          this.offset = Math.max(this.offset, update.update_id + 1);
          void this.handleUpdate(update);
        }
      } catch (err) {
        if (!this.isPolling) break;
        const msg = err instanceof Error ? err.message : 'Polling error';
        if (!msg.toLowerCase().includes('abort')) {
          this.lastError = msg;
          await new Promise((r) => setTimeout(r, 2500));
        }
      }
    }
  }

  private async handleUpdate(update: TelegramUpdate) {
    try {
      if (update.message) {
        await this.handleMessage(update.message);
      } else if (update.callback_query) {
        await this.handleCallback(update.callback_query);
      }
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : 'Update error';
    }
  }

  private async sendDiamondPackagesMenu(chatId: number) {
    const packages = listActivePackages();
    if (packages.length === 0) {
      await this.tgCall('sendMessage', {
        chat_id: chatId,
        text: 'দুঃখিত, এই মুহূর্তে কোনো ডায়মন্ড প্যাকেজ চালু নেই।',
      });
      return;
    }

    const keyboard: Array<Array<{ text: string; callback_data: string }>> = [];
    for (let i = 0; i < packages.length; i += 2) {
      const row: Array<{ text: string; callback_data: string }> = [];
      const left = packages[i];
      row.push({
        text: `💎 ${left.name} - ${left.price} ৳`,
        callback_data: `pkg:${left.id}`,
      });
      const right = packages[i + 1];
      if (right) {
        row.push({
          text: `💎 ${right.name} - ${right.price} ৳`,
          callback_data: `pkg:${right.id}`,
        });
      }
      keyboard.push(row);
    }
    keyboard.push([{ text: '❌ বাতিল', callback_data: 'cancel_flow' }]);

    await this.tgCall('sendMessage', {
      chat_id: chatId,
      text: [
        '💎 *ফ্রি ফায়ার ডায়মন্ড টপআপ:*',
        'আপনি যে প্যাকেজটি নিতে চান সেটি সিলেক্ট করুন:',
        '_(শুধু আপনার ফ্রি ফায়ার প্লেয়ার আইডি (UID) লাগবে)_',
      ].join('\n'),
      parse_mode: 'Markdown',
      reply_markup: { inline_keyboard: keyboard },
    });
  }

  private async sendDepositMethodsMenu(chatId: number) {
    const methods = listActivePaymentMethods();
    if (methods.length === 0) {
      await this.tgCall('sendMessage', {
        chat_id: chatId,
        text: 'দুঃখিত, ডিপোজিট মাধ্যম এখন বন্ধ আছে। এডমিনের সাথে যোগাযোগ করুন।',
      });
      return;
    }

    const keyboard = methods.map((pm) => [
      {
        text: `💳 ${pm.name} (${pm.account_type})`,
        callback_data: `dep_method:${pm.id}`,
      },
    ]);
    keyboard.push([{ text: '❌ বাতিল', callback_data: 'cancel_flow' }]);

    await this.tgCall('sendMessage', {
      chat_id: chatId,
      text: '💰 *ব্যালেন্স ডিপোজিট:*\nটাকা পাঠানোর মাধ্যম সিলেক্ট করুন:',
      parse_mode: 'Markdown',
      reply_markup: { inline_keyboard: keyboard },
    });
  }

  private async sendAccountSummary(chatId: number, telegramId: number) {
    const user = getUserById(telegramId);
    if (!user) return;
    await this.tgCall('sendMessage', {
      chat_id: chatId,
      text: [
        '👤 *আপনার একাউন্ট তথ্য:*',
        `• নাম: *${user.first_name}*`,
        `• ইউজার আইডি: \`${user.telegram_id}\``,
        `• বর্তমান ব্যালেন্স: *${user.balance.toFixed(2)} ৳*`,
        `• মোট ডিপোজিট: *${user.total_deposited.toFixed(2)} ৳*`,
        `• মোট খরচ: *${user.total_spent.toFixed(2)} ৳*`,
      ].join('\n'),
      parse_mode: 'Markdown',
      reply_markup: MAIN_REPLY_KEYBOARD,
    });
  }

  private async sendOrdersList(chatId: number, telegramId: number) {
    const orders = listUserOrders(telegramId, 8);
    if (orders.length === 0) {
      await this.tgCall('sendMessage', {
        chat_id: chatId,
        text: '📦 আপনি এখনো কোনো ডায়মন্ড টপআপ অর্ডার করেননি।',
        reply_markup: MAIN_REPLY_KEYBOARD,
      });
      return;
    }

    const lines = orders.map((o) => {
      const icon =
        o.status === 'completed'
          ? '✅ সম্পন্ন'
          : o.status === 'refunded'
            ? '↩️ রিফান্ড'
            : '⏳ পেন্ডিং';
      return `• *${o.order_code}* | ${o.package_name} (${o.amount} ৳)\n  UID: \`${o.player_uid}\` · ${icon}`;
    });

    await this.tgCall('sendMessage', {
      chat_id: chatId,
      text: `📦 *আপনার সাম্প্রতিক অর্ডারসমূহ:*\n\n${lines.join('\n\n')}`,
      parse_mode: 'Markdown',
      reply_markup: MAIN_REPLY_KEYBOARD,
    });
  }

  private async handleMessage(
    msg: NonNullable<TelegramUpdate['message']>
  ): Promise<void> {
    if (msg.chat.type !== 'private') return;
    const chatId = msg.chat.id;
    const userId = msg.from?.id ?? chatId;
    const firstName = msg.from?.first_name || msg.chat.first_name || 'User';
    const username = msg.from?.username || msg.chat.username;
    const userLabel = username ? `@${username}` : firstName;

    const user = upsertTelegramUser(userId, firstName, username);
    const text = (msg.text || '').trim();
    if (!text) return;

    if (text === '/start') {
      this.sessions.set(userId, { step: 'idle' });
      this.addActivity(userLabel, '/start', `Balance: ${user.balance} BDT`);
      await this.tgCall('sendMessage', {
        chat_id: chatId,
        text: [
          `👋 স্বাগতম *${firstName}*!`,
          '',
          '🔥 *Free Fire Diamond Top-Up Bot*-এ আপনাকে স্বাগতম।',
          `💰 আপনার বর্তমান ব্যালেন্স: *${user.balance.toFixed(2)} ৳*`,
          '',
          'নিচের বাটন থেকে ডিপোজিট করুন অথবা ডায়মন্ড টপআপ অর্ডার দিন:',
        ].join('\n'),
        parse_mode: 'Markdown',
        reply_markup: MAIN_REPLY_KEYBOARD,
      });
      return;
    }

    if (
      text === '/topup' ||
      text === '💎 ফ্রি ফায়ার ডায়মন্ড (টপআপ)'
    ) {
      this.sessions.set(userId, { step: 'idle' });
      this.addActivity(userLabel, 'Opened Packages', 'Viewing FF diamond list');
      await this.sendDiamondPackagesMenu(chatId);
      return;
    }

    if (text === '/deposit' || text === '💰 ডিপোজিট করুন') {
      this.sessions.set(userId, { step: 'idle' });
      this.addActivity(userLabel, 'Opened Deposit', 'Viewing payment methods');
      await this.sendDepositMethodsMenu(chatId);
      return;
    }

    if (text === '/balance' || text === '👤 আমার একাউন্ট') {
      this.sessions.set(userId, { step: 'idle' });
      await this.sendAccountSummary(chatId, userId);
      return;
    }

    if (text === '/orders' || text === '📦 আমার অর্ডার') {
      this.sessions.set(userId, { step: 'idle' });
      await this.sendOrdersList(chatId, userId);
      return;
    }

    if (text === '/myid') {
      await this.tgCall('sendMessage', {
        chat_id: chatId,
        text: `🆔 আপনার Telegram Chat ID:\n\`${chatId}\`\n\n(এডমিন অ্যালার্ট চালু করতে এই ID-টি এডমিন প্যানেলের *টেলিগ্রাম বট* ট্যাবে সেভ করুন)`,
        parse_mode: 'Markdown',
      });
      return;
    }

    if (text === '📞 সাপোর্ট ও নিয়ম') {
      this.sessions.set(userId, { step: 'idle' });
      await this.tgCall('sendMessage', {
        chat_id: chatId,
        text: [
          '📌 *টপআপ ও ডিপোজিটের নিয়ম:*',
          '১) প্রথমে *💰 ডিপোজিট করুন* বাটনে গিয়ে bKash/Nagad নাম্বারে টাকা পাঠিয়ে TrxID সাবমিট করুন।',
          '২) এডমিন যাচাই করে ব্যালেন্স এড করলে আপনার কাছে নোটিফিকেশন যাবে।',
          '৩) এরপর *💎 ফ্রি ফায়ার ডায়মন্ড (টপআপ)* থেকে প্যাকেজ বেছে শুধু আপনার সঠিক *Player UID* দিন।',
          '৪) ভুল UID দিলে অর্ডার রিফান্ড করা হবে না; পেন্ডিং অর্ডার বাতিল হলে ব্যালেন্স অটো রিফান্ড হয়।',
        ].join('\n'),
        parse_mode: 'Markdown',
        reply_markup: MAIN_REPLY_KEYBOARD,
      });
      return;
    }

    // Handle active multi-step session states
    const state = this.sessions.get(userId) ?? { step: 'idle' };

    if (state.step === 'awaiting_uid') {
      const uid = text.replace(/\s+/g, '');
      if (!/^\d{6,15}$/.test(uid)) {
        await this.tgCall('sendMessage', {
          chat_id: chatId,
          text: '⚠️ সঠিক Free Fire Player UID দিন (কেবল ৬ থেকে ১৫ ডিজিটের সংখ্যা, যেমন: `1234567890`):',
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [[{ text: '❌ বাতিল', callback_data: 'cancel_flow' }]],
          },
        });
        return;
      }

      const pkg = getPackageById(state.packageId);
      if (!pkg || !pkg.active) {
        this.sessions.set(userId, { step: 'idle' });
        await this.tgCall('sendMessage', {
          chat_id: chatId,
          text: 'দুঃখিত, এই প্যাকেজটি এখন বন্ধ রয়েছে। আবার চেষ্টা করুন।',
        });
        return;
      }

      this.sessions.set(userId, { step: 'idle' });
      await this.tgCall('sendMessage', {
        chat_id: chatId,
        text: [
          '📋 *অর্ডার কনফার্ম করুন:*',
          `• প্যাকেজ: *${pkg.name}*`,
          `• মূল্য: *${pkg.price} ৳*`,
          `• প্লেয়ার UID: \`${uid}\``,
          `• বর্তমান ব্যালেন্স: *${user.balance.toFixed(2)} ৳*`,
        ].join('\n'),
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [
            [
              {
                text: '✅ অর্ডার কনফার্ম করুন',
                callback_data: `confirm_order:${pkg.id}:${uid}`,
              },
            ],
            [{ text: '❌ বাতিল', callback_data: 'cancel_flow' }],
          ],
        },
      });
      return;
    }

    if (state.step === 'awaiting_deposit_amount') {
      const pm = getPaymentMethodById(state.methodId);
      const minAmt = pm?.min_amount ?? 20;
      const amount = Number(text.replace(/[^\d.]/g, ''));
      if (!Number.isFinite(amount) || amount < minAmt || amount > 100000) {
        await this.tgCall('sendMessage', {
          chat_id: chatId,
          text: `⚠️ সঠিক টাকার পরিমাণ লিখুন (সর্বনিম্ন ${minAmt} ৳ থেকে সর্বোচ্চ 100000 ৳):`,
          reply_markup: {
            inline_keyboard: [[{ text: '❌ বাতিল', callback_data: 'cancel_flow' }]],
          },
        });
        return;
      }

      this.sessions.set(userId, {
        step: 'awaiting_deposit_sender',
        methodId: state.methodId,
        amount,
      });
      await this.tgCall('sendMessage', {
        chat_id: chatId,
        text: `📱 যে নাম্বার থেকে *${amount} ৳* পাঠিয়েছেন, সেই নাম্বারটি লিখুন (যেমন: \`017XXXXXXXX\`):`,
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [[{ text: '❌ বাতিল', callback_data: 'cancel_flow' }]],
        },
      });
      return;
    }

    if (state.step === 'awaiting_deposit_sender') {
      const senderNumber = text.replace(/\s+/g, '');
      if (senderNumber.length < 6 || senderNumber.length > 22) {
        await this.tgCall('sendMessage', {
          chat_id: chatId,
          text: '⚠️ সঠিক সেন্ডার মোবাইল নাম্বার লিখুন:',
          reply_markup: {
            inline_keyboard: [[{ text: '❌ বাতিল', callback_data: 'cancel_flow' }]],
          },
        });
        return;
      }

      this.sessions.set(userId, {
        step: 'awaiting_deposit_trx',
        methodId: state.methodId,
        amount: state.amount,
        senderNumber,
      });
      await this.tgCall('sendMessage', {
        chat_id: chatId,
        text: '🧾 এবার পেমেন্টের *Transaction ID (TrxID)* লিখে পাঠান (যেমন: `BH82KA91X`):',
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [[{ text: '❌ বাতিল', callback_data: 'cancel_flow' }]],
        },
      });
      return;
    }

    if (state.step === 'awaiting_deposit_trx') {
      const trxId = text.replace(/\s+/g, '');
      if (trxId.length < 4 || trxId.length > 48) {
        await this.tgCall('sendMessage', {
          chat_id: chatId,
          text: '⚠️ সঠিক Transaction ID (TrxID) লিখুন:',
          reply_markup: {
            inline_keyboard: [[{ text: '❌ বাতিল', callback_data: 'cancel_flow' }]],
          },
        });
        return;
      }

      const pm = getPaymentMethodById(state.methodId);
      const dep = createDepositRequest({
        telegramId: userId,
        methodName: pm?.name || 'Mobile Banking',
        senderNumber: state.senderNumber,
        trxId,
        amount: state.amount,
      });
      this.sessions.set(userId, { step: 'idle' });
      this.addActivity(
        userLabel,
        'New Deposit',
        `${dep.deposit_code} · TrxID: ${dep.trx_id} · ${dep.amount} BDT`
      );

      await this.notifyAdmin(
        [
          '💰 *নতুন ডিপোজিট রিকোয়েস্ট!*',
          `• রিকোয়েস্ট: \`${dep.deposit_code}\``,
          `• ইউজার: *${firstName}* (${userLabel})`,
          `• মাধ্যম: *${dep.method_name}*`,
          `• পরিমাণ: *${dep.amount} ৳*`,
          `• সেন্ডার নাম্বার: \`${dep.sender_number}\``,
          `• Transaction ID: \`${dep.trx_id}\``,
        ].join('\n'),
        {
          inline_keyboard: [
            [
              {
                text: '✅ অনুমোদন করুন',
                callback_data: `admin_dep:approved:${dep.id}`,
              },
              {
                text: '❌ বাতিল করুন',
                callback_data: `admin_dep:rejected:${dep.id}`,
              },
            ],
          ],
        }
      );

      await this.tgCall('sendMessage', {
        chat_id: chatId,
        text: [
          '⏳ *ডিপোজিট রিকোয়েস্ট জমা হয়েছে!*',
          `• রিকোয়েস্ট আইডি: \`${dep.deposit_code}\``,
          `• মাধ্যম: *${dep.method_name}*`,
          `• পরিমাণ: *${dep.amount} ৳*`,
          `• নাম্বার: \`${dep.sender_number}\``,
          `• TrxID: \`${dep.trx_id}\``,
          '',
          'এডমিন যাচাই করে অনুমোদন দিলে সাথে সাথে আপনার ব্যালেন্সে টাকা যোগ হয়ে যাবে।',
        ].join('\n'),
        parse_mode: 'Markdown',
        reply_markup: MAIN_REPLY_KEYBOARD,
      });
      return;
    }

    await this.tgCall('sendMessage', {
      chat_id: chatId,
      text: 'নিচের বাটনগুলো ব্যবহার করে ডায়মন্ড টপআপ অথবা ডিপোজিট করুন 👇',
      reply_markup: MAIN_REPLY_KEYBOARD,
    });
  }

  private async handleCallback(
    cb: NonNullable<TelegramUpdate['callback_query']>
  ): Promise<void> {
    const data = cb.data || '';
    const chatId = cb.message?.chat.id ?? cb.from.id;
    const userId = cb.from.id;
    const firstName = cb.from.first_name || 'User';
    const userLabel = cb.from.username ? `@${cb.from.username}` : firstName;

    const user = upsertTelegramUser(userId, firstName, cb.from.username);

    await this.tgCall('answerCallbackQuery', {
      callback_query_id: cb.id,
    }).catch(() => undefined);

    if (data === 'cancel_flow') {
      this.sessions.set(userId, { step: 'idle' });
      await this.tgCall('sendMessage', {
        chat_id: chatId,
        text: '❌ বাতিল করা হয়েছে। মূল মেনু থেকে নতুন করে শুরু করতে পারেন।',
        reply_markup: MAIN_REPLY_KEYBOARD,
      });
      return;
    }

    if (data === 'start_deposit') {
      this.sessions.set(userId, { step: 'idle' });
      await this.sendDepositMethodsMenu(chatId);
      return;
    }

    if (data.startsWith('pkg:')) {
      const pkgId = Number(data.slice(4));
      const pkg = getPackageById(pkgId);
      if (!pkg || !pkg.active) {
        await this.tgCall('sendMessage', {
          chat_id: chatId,
          text: 'দুঃখিত, এই প্যাকেজটি পাওয়া যায়নি।',
        });
        return;
      }

      if (user.balance < pkg.price) {
        await this.tgCall('sendMessage', {
          chat_id: chatId,
          text: [
            '⚠️ *আপনার ব্যালেন্স অপর্যাপ্ত!*',
            `• প্যাকেজ: *${pkg.name}*`,
            `• প্রয়োজন: *${pkg.price} ৳*`,
            `• আপনার ব্যালেন্স: *${user.balance.toFixed(2)} ৳*`,
            '',
            'দয়া করে আগে ব্যালেন্স ডিপোজিট করুন:',
          ].join('\n'),
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [{ text: '💰 এখনই ডিপোজিট করুন', callback_data: 'start_deposit' }],
              [{ text: '❌ বাতিল', callback_data: 'cancel_flow' }],
            ],
          },
        });
        return;
      }

      this.sessions.set(userId, { step: 'awaiting_uid', packageId: pkg.id });
      await this.tgCall('sendMessage', {
        chat_id: chatId,
        text: `🎮 *${pkg.name}* (${pkg.price} ৳) সিলেক্ট করা হয়েছে।\n\nআপনার Free Fire Player ID *(UID)* লিখে পাঠান:`,
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [[{ text: '❌ বাতিল', callback_data: 'cancel_flow' }]],
        },
      });
      return;
    }

    if (data.startsWith('confirm_order:')) {
      const parts = data.split(':');
      const pkgId = Number(parts[1]);
      const uid = parts[2] || '';
      if (!Number.isFinite(pkgId) || !/^\d{6,15}$/.test(uid)) {
        await this.tgCall('sendMessage', {
          chat_id: chatId,
          text: 'অবৈধ অর্ডার তথ্য। আবার চেষ্টা করুন।',
        });
        return;
      }

      try {
        const { order, newBalance } = createTopupOrderAtomic({
          telegramId: userId,
          packageId: pkgId,
          playerUid: uid,
        });
        this.sessions.set(userId, { step: 'idle' });
        this.addActivity(
          userLabel,
          'New Top-Up Order',
          `${order.order_code} · ${order.package_name} · UID ${uid}`
        );

        await this.notifyAdmin(
          [
            '🎮 *নতুন ডায়মন্ড টপআপ অর্ডার!*',
            `• অর্ডার কোড: \`${order.order_code}\``,
            `• ইউজার: *${firstName}* (${userLabel})`,
            `• প্যাকেজ: *${order.package_name}* (${order.amount} ৳)`,
            `• Player UID: \`${order.player_uid}\``,
          ].join('\n'),
          {
            inline_keyboard: [
              [
                {
                  text: '✅ ডেলিভারি সম্পন্ন',
                  callback_data: `admin_ord:completed:${order.id}`,
                },
                {
                  text: '↩️ রিফান্ড করুন',
                  callback_data: `admin_ord:refunded:${order.id}`,
                },
              ],
            ],
          }
        );

        await this.tgCall('sendMessage', {
          chat_id: chatId,
          text: [
            '✅ *টপআপ অর্ডার সফলভাবে জমা হয়েছে!*',
            `• অর্ডার আইডি: \`${order.order_code}\``,
            `• প্যাকেজ: *${order.package_name}*`,
            `• প্লেয়ার UID: \`${order.player_uid}\``,
            `• কাটা হয়েছে: *${order.amount} ৳*`,
            `• অবশিষ্ট ব্যালেন্স: *${newBalance.toFixed(2)} ৳*`,
            '',
            '⏳ এডমিন অর্ডারটি প্রসেস করে ডেলিভারি দিলেই আপনি নোটিফিকেশন পাবেন।',
          ].join('\n'),
          parse_mode: 'Markdown',
          reply_markup: MAIN_REPLY_KEYBOARD,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Order failed';
        await this.tgCall('sendMessage', {
          chat_id: chatId,
          text: `❌ অর্ডার সম্পন্ন করা যায়নি: ${msg}`,
        });
      }
      return;
    }

    if (data.startsWith('admin_dep:')) {
      const cfg = getAdminNotificationConfig();
      if (!cfg.chatId || String(userId) !== cfg.chatId) {
        await this.tgCall('sendMessage', {
          chat_id: chatId,
          text: '⛔ শুধুমাত্র নির্ধারিত এডমিন এই অপশনটি ব্যবহার করতে পারবেন।',
        });
        return;
      }
      const [, decision, idStr] = data.split(':');
      const depId = Number(idStr);
      if (
        !Number.isFinite(depId) ||
        (decision !== 'approved' && decision !== 'rejected')
      ) {
        return;
      }
      try {
        const { deposit, newBalance } = resolveDepositAtomic(depId, decision);
        if (decision === 'approved') {
          await this.notifyUser(
            deposit.telegram_id,
            [
              '✅ *ডিপোজিট অনুমোদিত হয়েছে!*',
              `• আইডি: \`${deposit.deposit_code}\``,
              `• যোগ হয়েছে: *${deposit.amount} ৳* (${deposit.method_name})`,
              `• নতুন ব্যালেন্স: *${newBalance.toFixed(2)} ৳*`,
            ].join('\n')
          );
          await this.tgCall('sendMessage', {
            chat_id: chatId,
            text: `✅ ডিপোজিট \`${deposit.deposit_code}\` (${deposit.amount} ৳ · TrxID: \`${deposit.trx_id}\`) অনুমোদিত হয়েছে।`,
            parse_mode: 'Markdown',
          });
        } else {
          await this.notifyUser(
            deposit.telegram_id,
            `❌ *ডিপোজিট বাতিল হয়েছে*\n• আইডি: \`${deposit.deposit_code}\` (${deposit.amount} ৳)`
          );
          await this.tgCall('sendMessage', {
            chat_id: chatId,
            text: `❌ ডিপোজিট \`${deposit.deposit_code}\` বাতিল করা হয়েছে।`,
            parse_mode: 'Markdown',
          });
        }
      } catch (err) {
        await this.tgCall('sendMessage', {
          chat_id: chatId,
          text: `ℹ️ ${err instanceof Error ? err.message : 'Already processed.'}`,
        });
      }
      return;
    }

    if (data.startsWith('admin_ord:')) {
      const cfg = getAdminNotificationConfig();
      if (!cfg.chatId || String(userId) !== cfg.chatId) {
        await this.tgCall('sendMessage', {
          chat_id: chatId,
          text: '⛔ শুধুমাত্র নির্ধারিত এডমিন এই অপশনটি ব্যবহার করতে পারবেন।',
        });
        return;
      }
      const [, decision, idStr] = data.split(':');
      const ordId = Number(idStr);
      if (
        !Number.isFinite(ordId) ||
        (decision !== 'completed' && decision !== 'refunded')
      ) {
        return;
      }
      try {
        const { order, newBalance } = resolveOrderAtomic(ordId, decision);
        if (decision === 'completed') {
          await this.notifyUser(
            order.telegram_id,
            [
              '🎉 *আপনার ডায়মন্ড টপআপ সম্পন্ন হয়েছে!*',
              `• অর্ডার আইডি: \`${order.order_code}\``,
              `• প্যাকেজ: *${order.package_name}*`,
              `• প্লেয়ার UID: \`${order.player_uid}\``,
              'ধন্যবাদ! আবার অর্ডার করতে মেনু ব্যবহার করুন।',
            ].join('\n')
          );
          await this.tgCall('sendMessage', {
            chat_id: chatId,
            text: `✅ অর্ডার \`${order.order_code}\` (UID: \`${order.player_uid}\`) ডেলিভারি সম্পন্ন হয়েছে।`,
            parse_mode: 'Markdown',
          });
        } else {
          await this.notifyUser(
            order.telegram_id,
            [
              '↩️ *অর্ডার বাতিল ও ব্যালেন্স রিফান্ড*',
              `• অর্ডার আইডি: \`${order.order_code}\` (${order.package_name})`,
              `• রিফান্ড করা হয়েছে: *${order.amount} ৳*`,
              `• বর্তমান ব্যালেন্স: *${newBalance.toFixed(2)} ৳*`,
            ].join('\n')
          );
          await this.tgCall('sendMessage', {
            chat_id: chatId,
            text: `↩️ অর্ডার \`${order.order_code}\` রিফান্ড করা হয়েছে।`,
            parse_mode: 'Markdown',
          });
        }
      } catch (err) {
        await this.tgCall('sendMessage', {
          chat_id: chatId,
          text: `ℹ️ ${err instanceof Error ? err.message : 'Already processed.'}`,
        });
      }
      return;
    }

    if (data.startsWith('dep_method:')) {
      const methodId = Number(data.slice('dep_method:'.length));
      const pm = getPaymentMethodById(methodId);
      if (!pm || !pm.active) {
        await this.tgCall('sendMessage', {
          chat_id: chatId,
          text: 'দুঃখিত, এই পেমেন্ট মাধ্যমটি এখন চালু নেই।',
        });
        return;
      }

      this.sessions.set(userId, {
        step: 'awaiting_deposit_amount',
        methodId: pm.id,
      });

      await this.tgCall('sendMessage', {
        chat_id: chatId,
        text: [
          `💳 *${pm.name} ডিপোজিট তথ্য:*`,
          `• নাম্বার: \`${pm.account_number}\``,
          `• ধরন: ${pm.account_type}`,
          `• সর্বনিম্ন ডিপোজিট: *${pm.min_amount} ৳*`,
          '',
          `ℹ️ ${pm.instructions}`,
          '',
          'প্রথমে উক্ত নাম্বারে টাকা পাঠান, তারপর কত টাকা পাঠিয়েছেন *(Amount)* তা লিখে পাঠান (যেমন: `200`):',
        ].join('\n'),
        parse_mode: 'Markdown',
        reply_markup: {
          inline_keyboard: [[{ text: '❌ বাতিল', callback_data: 'cancel_flow' }]],
        },
      });
    }
  }
}

export const topupBot = new TopupTelegramBotManager();
