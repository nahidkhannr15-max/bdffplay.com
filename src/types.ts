export type Language = 'bn' | 'en';

export type MainAppTab =
  | 'topup'
  | 'results'
  | 'play'
  | 'my-matches'
  | 'profile';

export type AdminSectionTab =
  | 'tournaments'
  | 'finance'
  | 'catalog'
  | 'community'
  | 'bot';

export interface AuthStatus {
  hasEnvPasscode: boolean;
  needsSetup: boolean;
  authenticated: boolean;
}

export interface PlayerProfile {
  id: number;
  bfp_id: string;
  username: string;
  phone: string;
  ff_uid: string | null;
  ff_ign: string | null;
  bdt_balance: number;
  topup_balance: number;
  total_matches: number;
  total_won: number;
  last_spin_date: string | null;
  created_at: string;
  last_active_at: string;
}

export interface Tournament {
  id: number;
  match_code: string;
  category: 'BR' | 'CS' | 'LW';
  subcategory: string;
  title: string;
  rules_note: string;
  prize_pool: number;
  prize_breakdown: string;
  entry_fee: number;
  per_kill: number;
  match_type: string;
  map_name: string;
  pov: string;
  max_slots: number;
  starts_at: string;
  room_id: string | null;
  room_pass: string | null;
  room_visible: number;
  status: 'upcoming' | 'live' | 'completed' | 'cancelled';
  created_at: string;
  joined_count?: number;
  user_joined?: boolean;
  user_slot?: number | null;
}

export interface MatchEntry {
  id: number;
  tournament_id: number;
  player_id: number;
  slot_number: number;
  in_game_name: string;
  player_uid: string;
  entry_paid: number;
  kills: number;
  rank_position: number | null;
  prize_won: number;
  created_at: string;
  bfp_id?: string;
  username?: string;
}

export interface JoinedMatch extends Tournament {
  slot_number: number;
  in_game_name: string;
  player_uid: string;
  kills: number;
  rank_position: number | null;
  prize_won: number;
}

export interface PackageRow {
  id: number;
  name: string;
  price: number;
  server_region: string;
  category_tag: string;
  sort_order: number;
  active: number;
}

export interface PaymentMethodRow {
  id: number;
  name: string;
  account_number: string;
  account_type: string;
  instructions: string;
  min_amount: number;
  active: number;
}

export interface AppDepositRow {
  id: number;
  deposit_code: string;
  player_id: number;
  method_name: string;
  sender_number: string;
  trx_id: string;
  amount: number;
  status: 'pending' | 'approved' | 'rejected';
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  username?: string;
  bfp_id?: string;
}

export interface AppWithdrawRow {
  id: number;
  withdraw_code: string;
  player_id: number;
  method_name: string;
  receiver_number: string;
  amount: number;
  status: 'pending' | 'paid' | 'rejected';
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  username?: string;
  bfp_id?: string;
}

export interface AppTopupOrderRow {
  id: number;
  order_code: string;
  player_id: number;
  package_id: number | null;
  package_name: string;
  server_region: string;
  player_uid: string;
  amount: number;
  status: 'pending' | 'completed' | 'refunded';
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  username?: string;
  bfp_id?: string;
}

export interface NotificationRow {
  id: number;
  tab_type: 'App' | 'Matches' | 'Yours';
  target_player_id: number | null;
  title: string;
  message: string;
  created_at: string;
}

export interface SupportMessageRow {
  id: number;
  player_id: number | null;
  sender_name: string;
  contact: string;
  message: string;
  admin_reply: string | null;
  status: 'open' | 'replied';
  created_at: string;
  updated_at: string;
}

export interface LeaderboardEntry {
  id: number;
  bfp_id: string;
  username: string;
  total_matches: number;
  total_won: number;
}

export interface AppBootstrapPayload {
  player: PlayerProfile | null;
  tournaments: Tournament[];
  packages: PackageRow[];
  paymentMethods: PaymentMethodRow[];
  notifications: NotificationRow[];
  leaderboard: LeaderboardEntry[];
  supportChannelUrl: string;
}

export interface BotActivityEntry {
  id: string;
  timestamp: string;
  userLabel: string;
  action: string;
  detail: string;
}

export interface BotStatus {
  hasToken: boolean;
  connected: boolean;
  pollingActive: boolean;
  botUsername: string | null;
  botFirstName: string | null;
  lastError: string | null;
  activityLog: BotActivityEntry[];
}

export interface AdminNotifyConfig {
  chatId: string;
  enabled: boolean;
}

export interface DashboardStats {
  totalPlayers: number;
  liveTournaments: number;
  pendingDepositsCount: number;
  pendingDepositsAmount: number;
  pendingWithdrawalsCount: number;
  pendingWithdrawalsAmount: number;
  pendingTopupOrdersCount: number;
  openSupportCount: number;
  totalUsers: number;
  pendingOrdersCount: number;
  pendingOrdersAmount: number;
  completedSalesAmount: number;
  completedOrdersCount: number;
}

export interface OrderRow {
  id: number;
  order_code: string;
  telegram_id: number;
  package_id: number | null;
  package_name: string;
  player_uid: string;
  amount: number;
  status: 'pending' | 'completed' | 'refunded';
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  username?: string | null;
  first_name?: string;
}

export interface DepositRow {
  id: number;
  deposit_code: string;
  telegram_id: number;
  method_name: string;
  sender_number: string;
  trx_id: string;
  amount: number;
  status: 'pending' | 'approved' | 'rejected';
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  username?: string | null;
  first_name?: string;
}

export interface UserRow {
  telegram_id: number;
  username: string | null;
  first_name: string;
  balance: number;
  total_deposited: number;
  total_spent: number;
  created_at: string;
  last_active_at: string;
}

export interface AdminDashboardPayload {
  stats: DashboardStats;
  tournaments: Tournament[];
  appDeposits: AppDepositRow[];
  appWithdrawals: AppWithdrawRow[];
  appTopupOrders: AppTopupOrderRow[];
  players: PlayerProfile[];
  notifications: NotificationRow[];
  supportMessages: SupportMessageRow[];
  orders: OrderRow[];
  deposits: DepositRow[];
  users: UserRow[];
  packages: PackageRow[];
  paymentMethods: PaymentMethodRow[];
  adminNotify: AdminNotifyConfig;
  supportChannelUrl: string;
  botStatus: BotStatus;
}
