export interface ChatAttachment {
  name: string;
  size: string;
  type: 'pdf' | 'image';
}

export interface ChatMessage {
  id: string;
  sender: 'me' | 'them';
  text: string;
  timestamp: string;
  status?: 'sent' | 'delivered' | 'read';
  attachment?: ChatAttachment;
  dateGroup?: string;
}

export interface ChatConversation {
  id: string;
  participant: {
    name: string;
    username: string;
    avatarUrl?: string;
    avatarColor: string;
    online: boolean;
    lastSeen?: string;
  };
  unreadCount: number;
  lastMessageTime: string;
  messages: ChatMessage[];
}

export const MOCK_CONVERSATIONS: ChatConversation[] = [
  {
    id: 'conv-1',
    participant: {
      name: 'Nicholas Jackson',
      username: 'nicholas_j',
      avatarColor: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300',
      online: true,
    },
    unreadCount: 0,
    lastMessageTime: '2m ago',
    messages: [
      {
        id: 'm-1',
        sender: 'them',
        text: 'Hi, good morning. I just wanted to check in regarding the DBMS Handwritten Notes. Does the bundle include the ER-diagram cheat sheet and SQL practice queries?',
        timestamp: '09:23',
        dateGroup: 'Today',
      },
      {
        id: 'm-2',
        sender: 'me',
        text: "Good morning! Thank you for reaching out 😊\nYes, I'm happy to confirm that both the ER-diagram cheat sheet and 50+ solved SQL queries are included.",
        timestamp: '09:24',
        status: 'read',
      },
      {
        id: 'm-3',
        sender: 'me',
        text: 'The PDF is 300 DPI scanned and fully searchable.',
        timestamp: '09:24',
        status: 'read',
      },
      {
        id: 'm-4',
        sender: 'me',
        text: "Here's your sample preview code: NA-DSA-2026\nYou can also view the chapter index directly on the note page.",
        timestamp: '09:24',
        status: 'read',
      },
      {
        id: 'm-5',
        sender: 'them',
        text: 'Thank you for the update! I appreciate the quick response. Do you happen to know how many pages are in the SQL unit?',
        timestamp: '09:27',
      },
      {
        id: 'm-6',
        sender: 'me',
        text: "You're very welcome 😊 The SQL & Normalization unit has 28 pages with step-by-step normalization examples from 1NF to BCNF.",
        timestamp: '09:28',
        status: 'read',
      },
      {
        id: 'm-7',
        sender: 'them',
        text: "That sounds great, thank you for clarifying. I'll grab the notes right away!",
        timestamp: '09:54',
      },
    ],
  },
  {
    id: 'conv-2',
    participant: {
      name: 'Shirley Brooks',
      username: 'shirley_b',
      avatarColor: 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300',
      online: true,
    },
    unreadCount: 2,
    lastMessageTime: '10m ago',
    messages: [
      {
        id: 'mp-1',
        sender: 'them',
        text: "Thanks! I've completed the payment for the DSA Complete Notes.",
        timestamp: '10:12',
        dateGroup: 'Today',
      },
      {
        id: 'mp-2',
        sender: 'them',
        text: 'Could you confirm once the PDF download link is unlocked?',
        timestamp: '10:13',
      },
    ],
  },
  {
    id: 'conv-3',
    participant: {
      name: 'Jason Davis',
      username: 'jason_d',
      avatarColor: 'bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
      online: true,
    },
    unreadCount: 0,
    lastMessageTime: '12m ago',
    messages: [
      {
        id: 'm-21',
        sender: 'me',
        text: "We're sorry to hear that. Could you share which page had the blurry scan so I can re-upload it?",
        timestamp: '09:42',
        status: 'read',
        dateGroup: 'Today',
      },
    ],
  },
  {
    id: 'conv-4',
    participant: {
      name: 'Michael Johnson',
      username: 'michael_j',
      avatarColor: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
      online: false,
      lastSeen: 'Last seen 30m ago',
    },
    unreadCount: 5,
    lastMessageTime: '1h ago',
    messages: [
      {
        id: 'm-31',
        sender: 'them',
        text: 'Do you have these Operating Systems notes in a printable black-and-white version?',
        timestamp: '08:50',
        dateGroup: 'Today',
      },
    ],
  },
  {
    id: 'conv-5',
    participant: {
      name: 'Eric Anderson',
      username: 'eric_a',
      avatarColor: 'bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300',
      online: true,
    },
    unreadCount: 0,
    lastMessageTime: '1h ago',
    messages: [
      {
        id: 'm-41',
        sender: 'me',
        text: 'Yes, absolutely. Your notes bundle has already been updated with the 2026 syllabus.',
        timestamp: '08:30',
        status: 'read',
        dateGroup: 'Today',
      },
    ],
  },
  {
    id: 'conv-6',
    participant: {
      name: 'Matthew Martinez',
      username: 'matt_m',
      avatarColor: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-500/20 dark:text-cyan-300',
      online: false,
      lastSeen: 'Last seen 2h ago',
    },
    unreadCount: 0,
    lastMessageTime: '1h ago',
    messages: [
      {
        id: 'm-51',
        sender: 'me',
        text: 'Of course! Your sample chapter PDF is attached here.',
        timestamp: '08:15',
        status: 'read',
        dateGroup: 'Today',
      },
    ],
  },
  {
    id: 'conv-7',
    participant: {
      name: 'Christopher Moore',
      username: 'chris_moore',
      avatarColor: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300',
      online: true,
    },
    unreadCount: 1,
    lastMessageTime: '1h ago',
    messages: [
      {
        id: 'm-61',
        sender: 'them',
        text: 'I just sent the payment receipt via email, please check.',
        timestamp: '08:05',
        dateGroup: 'Today',
      },
    ],
  },
  {
    id: 'conv-8',
    participant: {
      name: 'Patricia Young',
      username: 'patricia_y',
      avatarColor: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
      online: false,
      lastSeen: 'Last seen 1h ago',
    },
    unreadCount: 1,
    lastMessageTime: '2h ago',
    messages: [
      {
        id: 'mp-21',
        sender: 'them',
        text: 'Hi, are the Organic Chemistry notes still available? I tried checking out earlier.',
        timestamp: '08:40',
        dateGroup: 'Today',
      },
    ],
  },
  {
    id: 'conv-9',
    participant: {
      name: 'Gary Clark',
      username: 'gary_c',
      avatarColor: 'bg-teal-100 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300',
      online: false,
      lastSeen: 'Last seen 4h ago',
    },
    unreadCount: 0,
    lastMessageTime: '2h ago',
    messages: [
      {
        id: 'm-71',
        sender: 'them',
        text: 'How long does it usually take to get the verified seller badge?',
        timestamp: '07:20',
        dateGroup: 'Today',
      },
    ],
  },
  {
    id: 'conv-10',
    participant: {
      name: 'Jacob Williams',
      username: 'jacob_w',
      avatarColor: 'bg-slate-200 text-slate-700 dark:bg-slate-700/60 dark:text-slate-300',
      online: false,
      lastSeen: 'Last seen 5h ago',
    },
    unreadCount: 0,
    lastMessageTime: '2h ago',
    messages: [
      {
        id: 'm-81',
        sender: 'them',
        text: 'Can you help me update the semester tag on my uploaded notes?',
        timestamp: '07:05',
        dateGroup: 'Today',
      },
    ],
  },
  {
    id: 'conv-11',
    participant: {
      name: 'Sam Clark',
      username: 'sam_clark',
      avatarColor: 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/20 dark:text-fuchsia-300',
      online: false,
      lastSeen: 'Last seen 6h ago',
    },
    unreadCount: 0,
    lastMessageTime: '6h ago',
    messages: [
      {
        id: 'm-91',
        sender: 'them',
        text: 'Alright, thank you for the quick response!',
        timestamp: 'Yesterday',
        dateGroup: 'Yesterday',
      },
    ],
  },
  {
    id: 'conv-12',
    participant: {
      name: 'Edward Clark',
      username: 'edward_c',
      avatarColor: 'bg-lime-100 text-lime-700 dark:bg-lime-500/20 dark:text-lime-300',
      online: false,
      lastSeen: 'Last seen 9h ago',
    },
    unreadCount: 0,
    lastMessageTime: '9h ago',
    messages: [
      {
        id: 'm-101',
        sender: 'them',
        text: 'The notes downloaded cleanly and everything is super legible.',
        timestamp: 'Yesterday',
        dateGroup: 'Yesterday',
      },
    ],
  },
];
