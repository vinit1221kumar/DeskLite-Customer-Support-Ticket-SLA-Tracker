export type UserRole = 'customer' | 'agent';

export type TicketCategory = 'Billing' | 'Technical' | 'Account' | 'General';

export type TicketPriority = 'Low' | 'Medium' | 'High' | 'Urgent';

export type TicketStatus =
  | 'Open'
  | 'In Progress'
  | 'Waiting on Customer'
  | 'Resolved';

export interface Profile {
  id: string;
  full_name: string;
  role: UserRole;
  created_at: string;
}

export interface Ticket {
  id: string;
  ticket_code: string;
  title: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  customer_id: string;
  assigned_agent_id: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  customer?: Pick<Profile, 'id' | 'full_name' | 'role'> | null;
  assigned_agent?: Pick<Profile, 'id' | 'full_name' | 'role'> | null;
}

export interface TicketMessage {
  id: string;
  ticket_id: string;
  sender_id: string;
  message: string;
  is_internal: boolean;
  created_at: string;
  sender?: Pick<Profile, 'id' | 'full_name' | 'role'> | null;
}

export const TICKET_CATEGORIES: TicketCategory[] = [
  'Billing',
  'Technical',
  'Account',
  'General',
];

export const TICKET_PRIORITIES: TicketPriority[] = [
  'Low',
  'Medium',
  'High',
  'Urgent',
];

export const TICKET_STATUSES: TicketStatus[] = [
  'Open',
  'In Progress',
  'Waiting on Customer',
  'Resolved',
];
