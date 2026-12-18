import { typedPhone } from '../utils/inputValidators';
import { useState, useEffect, useRef } from 'react';
import LegalSections from '../components/LegalSections';
import { LEGAL_CONTENT } from '../data/legalContent';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../App';
import CreatorProfileModal from '../components/CreatorProfileModal';
import axios from 'axios';
import { toast } from 'sonner';
import { apiErrorMessage } from '../utils/apiError';
import { DEFAULT_NOTIF, DEFAULT_PRIVACY, mergeNotif, mergePrivacy, persistPrefs } from '../utils/creatorPrefs';
import {
  User,
  UserX,
  Lock,
  Shield,
  AlertTriangle,
  Camera,
  Save,
  LayoutDashboard,
  Zap,
  Star,
  Briefcase,
  FileCheck,
  MessageSquare,
  IndianRupee,
  Settings,
  Search,
  Bell,
  HelpCircle,
  Building2,
  Users,
  CreditCard,
  Wallet,
  CheckCircle,
  ChevronRight,
  ChevronLeft,
  MoreVertical,
  UserPlus,
  ClipboardList,
  Upload,
  Trash2,
  RefreshCw,
  BarChart3,
  LifeBuoy,
  Bolt,
  FileText,
  Package,
  Instagram,
  Twitter,
  Linkedin,
  Youtube,
  Heart,
  ExternalLink,
  ScrollText,
  BookOpen,
  Cookie,
  X,
  Mail,
  Eye,
  Pencil,
  BadgeCheck,
  LogOut
} from 'lucide-react';
import DashboardLayout from '../components/DashboardLayout';
import CreatorTopNavLayout from '../components/CreatorTopNavLayout';
import BrandTopNavLayout from '../components/BrandTopNavLayout';
import CreatorPageHead from '../components/CreatorPageHead';
import BrandPageHead from '../components/BrandPageHead';
import './CreatorDashboard.css';
import './ProfileSettings.css';
import '../styles/creator-marketplace.css';
import '../styles/brand-ui-settings.css';
import '../styles/brand-ui-mobile-b.css';
import '../styles/creator-ui-settings.css';
import '../styles/creator-ui-mobile-profile.css';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8000';
const API = `${BACKEND_URL}/api`;

const getInitial = (name) => (name || 'U').trim().charAt(0).toUpperCase();
// First real letter for a team avatar — skips a leading "@" so a handle like
// "@HappyPhoenix304" shows "H", not "@".
const teamInitial = (name) => (String(name || 'U').replace(/[^a-zA-Z0-9]/g, '').charAt(0) || 'U').toUpperCase();
const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

// The three team roles a brand can grant, shown as selectable cards so the
// person inviting sees exactly what each one can do (replaces the raw browser
// prompt that used to ask only for an email).
const TEAM_ROLES = [
  { key: 'admin', label: 'Admin', Icon: Shield, desc: 'Full access, and can invite or remove other team members.' },
  { key: 'member', label: 'Member', Icon: Pencil, desc: 'Can create and manage campaigns, deals and work - but not the team.' },
  { key: 'viewer', label: 'Viewer', Icon: Eye, desc: 'Read-only. Can see everything but cannot make changes.' },
];

function InviteModal({ email, setEmail, role, setRole, inviting, onSubmit, onClose }) {
  const submit = (e) => { e.preventDefault(); onSubmit(); };
  return (
    <div className="im-overlay" onClick={onClose}>
      <div className="im-card" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="im-x" onClick={onClose} aria-label="Close"><X size={18} /></button>
        <div className="im-head">
          <span className="im-ic"><UserPlus size={20} /></span>
          <div>
            <h3>Invite a team member</h3>
            <p>They’ll get an email link to set a password and join your workspace.</p>
          </div>
        </div>

        <form onSubmit={submit} className="im-body">
          <label className="im-field">
            <span>Email address</span>
            <div className="im-input">
              <Mail size={16} />
              <input
                type="email"
                autoFocus
                placeholder="teammate@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </label>

          <div className="im-field">
            <span>Role &amp; access</span>
            <div className="im-roles">
              {TEAM_ROLES.map((r) => (
                <button
                  type="button"
                  key={r.key}
                  className={`im-role ${role === r.key ? 'on' : ''}`}
                  onClick={() => setRole(r.key)}
                >
                  <span className="im-role-ic"><r.Icon size={16} /></span>
                  <span className="im-role-txt">
                    <strong>{r.label}</strong>
                    <small>{r.desc}</small>
                  </span>
                  <span className="im-radio" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>

          <div className="im-foot">
            <button type="button" className="im-ghost" onClick={onClose}>Cancel</button>
            <button type="submit" className="im-send" disabled={inviting || !email.trim()}>
              {inviting ? 'Sending…' : 'Send invitation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const getLevelInfo = (completedWorks) => {
  if (completedWorks >= 20) {
    return {
      badge: 'L2 (Pro)',
      level: 'L2 Professional',
      color: '#07074e',
      subtitle: 'Promo Eligible',
      nextLevel: null,
      currentWorks: completedWorks,
      nextWorks: null,
      benefits: '10% Higher Base Rates & Premium Support'
    };
  }
  if (completedWorks >= 10) {
    return {
      badge: 'L1 (Rising)',
      level: 'L1 Rising Star',
      color: '#27ae60',
      subtitle: 'Verified',
      nextLevel: 'L2 Professional',
      currentWorks: completedWorks,
      nextWorks: 20,
      benefits: 'Verified badge & Priority support'
    };
  }
  return {
    badge: 'New Creator',
    level: 'New Creator',
    color: '#999',
    subtitle: 'Not Verified',
    nextLevel: 'L1 Rising Star',
    currentWorks: completedWorks,
    nextWorks: 10,
    benefits: 'Complete 10 works to reach L1 Rising Star'
  };
};

const BRAND_TABS = [
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'company', label: 'Company', icon: Building2 },
  { id: 'team', label: 'Team Members', icon: Users },
  { id: 'billing', label: 'Billing', icon: CreditCard },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'privacy', label: 'Privacy & Security', icon: Shield },
  // Password + 2FA panel (renderBrandPanel's fallthrough); it had no tab, so brands could not open it.
  { id: 'security', label: 'Security', icon: Lock },
  { id: 'follow', label: 'Follow Us', icon: Heart }
];

// ugcad.io official social profiles (real brand logos as inline SVG).
const SOCIAL_LINKS = [
  { name: 'Instagram', handle: '@ugcad.app', icon: Instagram, url: 'https://www.instagram.com/ugcad.app?utm_source=ig_web_button_share_sheet&igsh=ZDNlZDc0MzIxNw==', color: 'linear-gradient(45deg,#f09433,#e6683c 25%,#dc2743 50%,#cc2366 75%,#bc1888)', path: 'M12 2c2.717 0 3.056.01 4.122.06 1.065.05 1.79.217 2.428.465.66.254 1.216.598 1.772 1.153a4.908 4.908 0 0 1 1.153 1.772c.247.637.415 1.363.465 2.428.048 1.066.06 1.405.06 4.122 0 2.717-.01 3.056-.06 4.122-.05 1.065-.218 1.79-.465 2.428a4.883 4.883 0 0 1-1.153 1.772 4.915 4.915 0 0 1-1.772 1.153c-.637.247-1.363.415-2.428.465-1.066.048-1.405.06-4.122.06-2.717 0-3.056-.01-4.122-.06-1.065-.05-1.79-.218-2.428-.465a4.89 4.89 0 0 1-1.772-1.153 4.904 4.904 0 0 1-1.153-1.772c-.248-.637-.415-1.363-.465-2.428C2.013 15.056 2 14.717 2 12c0-2.717.01-3.056.06-4.122.05-1.066.217-1.79.465-2.428a4.88 4.88 0 0 1 1.153-1.772A4.897 4.897 0 0 1 5.45 2.525c.638-.248 1.362-.415 2.428-.465C8.944 2.013 9.283 2 12 2zm0 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm6.5-.25a1.25 1.25 0 0 0-2.5 0 1.25 1.25 0 0 0 2.5 0zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z' },
  { name: 'Twitter / X', handle: '@ugcad_io', comingSoon: true, color: '#000000', path: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z' },
  { name: 'LinkedIn', handle: 'UGCad.io', url: 'https://www.linkedin.com/company/ugcad-io/about/', color: '#0a66c2', path: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z' },
  { name: 'YouTube', handle: 'UGCad.io', comingSoon: true, color: '#ff0000', path: 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z' }
];

const CREATOR_NOTIF_ROWS = [
  ['brief_matches', 'New brief matches', 'When a campaign matches your niche & rates', Zap],
  ['bid_updates', 'Bid updates', 'Shortlisted, accepted or rejected bids', FileCheck],
  ['messages', 'Direct messages', 'New chat messages from brands', MessageSquare],
  ['payout_alerts', 'Payout alerts', 'Escrow release and withdrawal updates', IndianRupee],
  ['weekly_digest', 'Weekly digest', 'A summary of your activity and earnings', FileText]
];

const CREATOR_PRIVACY_ROWS = [
  ['public_profile', 'Public profile', 'Let brands discover your profile in search', Search],
  ['show_earnings', 'Show earnings', 'Display total earned on your public profile', IndianRupee],
  ['allow_messages', 'Allow direct messages', 'Let brands message you without a deal', MessageSquare]
];


const BRAND_PRIVACY_ROWS = [
  ['public_profile', 'Brand profile visibility', 'Show your brand profile to creators', Building2],
  ['allow_messages', 'Allow creator messages', 'Let creators contact your workspace about collaborations', MessageSquare],
];

// Legal / policy documents - shown in-app in a modal card when opened.
const COOKIE_AND_OTHER_DOCS = [
  {
    id: 'cookies', name: 'Cookie Policy', desc: 'How cookies and tracking are used', icon: Cookie, updated: 'July 2026',
    sections: [
      { h: 'What are cookies', p: 'Cookies are small text files stored on your device that help websites work and remember your preferences.' },
      { h: 'Essential cookies', p: 'Required for the platform to function - keeping you signed in, securing your session and enabling core features. These cannot be turned off.' },
      { h: 'Preference cookies', p: 'Remember choices like your language and dashboard settings to personalise your experience.' },
      { h: 'Analytics cookies', p: 'Help us understand how the platform is used so we can improve performance and features. This data is aggregated.' },
      { h: 'Managing cookies', p: 'You can control or delete cookies through your browser settings. Blocking essential cookies may affect how UGCad.io works.' },
    ],
  },
];

// The full documents come from the owner's legal Google Doc (src/data/legalContent.js). The cookie
// policy was not part of that doc, so it keeps its own short copy.
export const LEGAL_DOCS = [
  { ...LEGAL_CONTENT.privacy, icon: Shield, full: true },
  { ...LEGAL_CONTENT.terms, icon: ScrollText, full: true },
  { ...LEGAL_CONTENT.agreement, icon: FileText, full: true },
  { ...LEGAL_CONTENT.guidelines, icon: BookOpen, full: true },
  ...COOKIE_AND_OTHER_DOCS,
];

const defaultBrandProfile = {
  brand_name: '',
  contact_person: '',
  work_email: '',
  phone_number: '',
  website_url: '',
  logo_url: ''
};

// Dropdown options for the brand Company Details form.
const BUSINESS_TYPES = [
  'Sole Proprietorship', 'Partnership', 'LLP (Limited Liability Partnership)',
  'Private Limited (Pvt Ltd)', 'One Person Company (OPC)', 'Public Limited',
  'Individual / Freelancer', 'NGO / Non-profit', 'Other',
];
const BUSINESS_CATEGORIES = [
  'Fashion & Apparel', 'Beauty & Cosmetics', 'Health & Wellness', 'Food & Beverage',
  'Electronics & Tech', 'Home & Living', 'Fitness & Sports', 'Jewellery & Accessories',
  'Travel & Hospitality', 'Baby & Kids', 'Automotive', 'Finance & Fintech',
  'Education', 'Gaming', 'Pets', 'Other',
];

const defaultCompany = {
  business_type: '',
  gst_number: '',
  business_category: '',
  country: 'India',
  billing_address: '',
  city: '',
  state: '',
  pincode: '',
  kyb_status: 'pending'
};

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan',
  'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi',
  'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'
];

const defaultTeam = { members: [], seat_limit: 10, seats_used: 0 };
const defaultBilling = {
  plan_name: 'Starter',
  commission_rate: 20,
  next_billing_date: '',
  monthly_budget_used: 0,
  monthly_budget_limit: 0,
  billing_history: [],
  payment_methods: []
};
const defaultNotifications = {
  new_creator_applications: true,
  deal_status_updates: true,
  payment_escrow_alerts: true,
  direct_messages: true,
  weekly_workspace_reports: false
};
const defaultSummary = { active_plan: 'Starter', wallet_balance: 0, team_count: 0 };

export default function ProfileSettings() {
  const { user, logout, setUser } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('profile');
  const [brandTab, setBrandTab] = useState('profile');
  // Mobile settings drill-down: show the tab list first, open a panel on tap.
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches);
  const [brandDetailOpen, setBrandDetailOpen] = useState(false);
  const [creatorFocus, setCreatorFocus] = useState('all'); // security | standing | legal | account | all
  const [creatorDetailOpen, setCreatorDetailOpen] = useState(() => new URLSearchParams(window.location.search).get('tab') === 'profile');
  const [loading, setLoading] = useState(false);
  const [brandLoading, setBrandLoading] = useState(false);
  const [brandLoadError, setBrandLoadError] = useState(''); // brand settings could not be read: show Retry, not blank forms
  const [brandProfile, setBrandProfile] = useState(defaultBrandProfile);

  const closeCreatorSettingsDetail = () => {
    setCreatorDetailOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };
  const [company, setCompany] = useState(defaultCompany);
  const [team, setTeam] = useState(defaultTeam);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  const [inviting, setInviting] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [billing, setBilling] = useState(defaultBilling);
  const [notificationPrefs, setNotificationPrefs] = useState(defaultNotifications);
  const [summary, setSummary] = useState(defaultSummary);
  const [logoUploading, setLogoUploading] = useState(false);
  
  // Profile states
  const [bio, setBio] = useState('');
  const [description, setDescription] = useState('');
  const [profilePhoto, setProfilePhoto] = useState(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [profileBanner, setProfileBanner] = useState(user?.banner || user?.profile?.banner || '');
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const bannerInputRef = useRef(null);
  const [gender, setGender] = useState('');
  const [languages, setLanguages] = useState([]);
  const [country, setCountry] = useState('');
  const [ageRange, setAgeRange] = useState('');
  
  // Password states
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  // 2FA states
  const [twoFAEnabled, setTwoFAEnabled] = useState(false);
  const [qrCode, setQrCode] = useState('');
  const [secret, setSecret] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [disablePassword, setDisablePassword] = useState('');
  const [showQR, setShowQR] = useState(false);

  // Creator level states
  const [completedWorks, setCompletedWorks] = useState(0);

  // Policy strikes / account standing (applies to creators and brands alike).
  const [warnings, setWarnings] = useState(null);

  // Preferences live on the server (GET /auth/me, PUT /profile/preferences). `saved*` is the
  // last server-confirmed copy, used to roll the toggles back when a save fails.
  const [creatorNotif, setCreatorNotif] = useState(DEFAULT_NOTIF);
  const [privacy, setPrivacy] = useState(DEFAULT_PRIVACY);
  const [savedNotif, setSavedNotif] = useState(DEFAULT_NOTIF);
  const [savedPrivacy, setSavedPrivacy] = useState(DEFAULT_PRIVACY);
  // False until /auth/me answered: saving defaults over real server prefs must not be possible.
  const [prefsLoaded, setPrefsLoaded] = useState(false);

  const [legalDoc, setLegalDoc] = useState(null);
  const [accountAction, setAccountAction] = useState(null);
  const putPrefs = (body) => axios.put(`${API}/profile/preferences`, body);
  const savePrefsGroup = async (key, next, saved, setCurrent, setSaved, okMsg, failMsg) => {
    if (!prefsLoaded) { toast.error('Your preferences have not loaded yet. Refresh the page and try again.'); return; }
    const r = await persistPrefs(putPrefs, key, next, saved);
    setCurrent(r.value);
    if (r.ok) { setSaved(r.value); toast.success(okMsg); }
    else toast.error(apiErrorMessage(r.error, failMsg));
  };
  const saveCreatorNotif = () => savePrefsGroup('notification_prefs', creatorNotif, savedNotif, setCreatorNotif, setSavedNotif,
    'Notification preferences saved', 'Could not save notification preferences');
  const savePrivacy = () => savePrefsGroup('privacy', privacy, savedPrivacy, setPrivacy, setSavedPrivacy,
    'Privacy settings saved', 'Could not save privacy settings');

  const confirmDeactivate = async () => {
    try {
      await axios.post(`${API}/profile/deactivate`);
      toast.success('Account deactivated');
      logout();
    } catch {
      toast.error('Could not deactivate right now - please email support@ugcad.io');
    }
  };

  const confirmDeleteAccount = async () => {
    try {
      await axios.delete(`${API}/profile`);
      toast.success('Account deleted');
      logout();
    } catch {
      toast.error('Could not delete right now - please email support@ugcad.io');
    }
  };

  const handleDeactivate = () => setAccountAction('deactivate');
  const handleDeleteAccount = () => setAccountAction('delete');

  const runAccountAction = async () => {
    const action = accountAction;
    if (!action) return;
    setLoading(true);
    if (action === 'deactivate') await confirmDeactivate();
    else await confirmDeleteAccount();
    setLoading(false);
  };

  const renderAccountActionCard = () => {
    if (!accountAction) return null;
    const deleting = accountAction === 'delete';
    return (
      <div className="account-confirm-overlay" role="presentation" onMouseDown={() => !loading && setAccountAction(null)}>
        <section
          className="account-confirm-card"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="account-confirm-title"
          onMouseDown={(e) => e.stopPropagation()}
        >
          <span className={`account-confirm-icon${deleting ? ' is-delete' : ''}`}>
            {deleting ? <Trash2 size={25} /> : <UserX size={25} />}
          </span>
          <h2 id="account-confirm-title">{deleting ? 'Delete account permanently?' : 'Deactivate your account?'}</h2>
          <p>
            {deleting
              ? 'All your profile information, activity, and account data will be permanently removed. This action cannot be undone.'
              : 'Your profile will be hidden until you log back in. You can reactivate your account at any time.'}
          </p>
          <div className="account-confirm-actions">
            <button type="button" className="account-confirm-cancel" onClick={() => setAccountAction(null)} disabled={loading}>Cancel</button>
            <button type="button" className={`account-confirm-submit${deleting ? ' is-delete' : ''}`} onClick={runAccountAction} disabled={loading}>
              {loading ? 'Please wait…' : deleting ? 'Delete permanently' : 'Deactivate account'}
            </button>
          </div>
        </section>
        <style>{`
          .account-confirm-overlay{position:fixed;inset:0;z-index:1600;display:grid;place-items:center;overflow-y:auto;padding:max(20px,env(safe-area-inset-top)) max(20px,env(safe-area-inset-right)) max(20px,env(safe-area-inset-bottom)) max(20px,env(safe-area-inset-left));background:rgba(15,22,58,.55);backdrop-filter:blur(5px)}
          .account-confirm-card{width:min(460px,100%);max-height:calc(100dvh - 40px);overflow-y:auto;padding:30px;background:#fff;border:1px solid #eef0f6;border-radius:22px;box-shadow:0 30px 80px rgba(15,22,58,.3);text-align:center;animation:accountConfirmIn .18s ease}
          @keyframes accountConfirmIn{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}
          .account-confirm-icon{width:56px;height:56px;margin:0 auto 17px;display:grid;place-items:center;border-radius:16px;background:#fff4e5;color:#c56a08}
          .account-confirm-icon.is-delete{background:#fff0f3;color:#e11d48}
          .account-confirm-card h2{margin:0 0 9px;color:#15163a;font-size:21px;font-family:var(--font-head,'Plus Jakarta Sans',sans-serif)}
          .account-confirm-card p{margin:0 auto;color:#6f7494;font-size:14px;line-height:1.6;max-width:390px}
          .account-confirm-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:25px}
          .account-confirm-actions button{min-height:44px;padding:10px 17px;border-radius:11px;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer}
          .account-confirm-actions button:disabled{opacity:.6;cursor:not-allowed}
          .account-confirm-cancel{border:1px solid #dfe2ee;background:#fff;color:#4b506d}
          .account-confirm-submit{border:1px solid #e5a544;background:#fff7e8;color:#a85705}
          .account-confirm-submit.is-delete{border-color:#e11d48;background:#e11d48;color:#fff}
          @media(max-width:520px){.account-confirm-card{padding:24px 18px}.account-confirm-actions{flex-direction:column-reverse}.account-confirm-actions button{width:100%}}
        `}</style>
      </div>
    );
  };

  useEffect(() => {
    fetchUserData();
    check2FAStatus();
    fetchWarnings();
    if (user?.role === 'creator') {
      fetchCreatorStats();
    }
  }, [user?.role]);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    const on = () => setIsMobile(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const fetchWarnings = async () => {
    try {
      const res = await axios.get(`${API}/chat/warnings`);
      setWarnings(res.data);
    } catch {
      /* non-critical — the standing card just won't render */
    }
  };

  // Policy-strike / account-standing card, shown in both the creator and brand
  // Privacy & Security tabs so users can always see how many strikes they carry.
  const renderAccountStanding = () => {
    if (!warnings) return null;
    const strikes = warnings.warning_count || 0;
    const cardsOnly = warnings.action_cards_only_until && new Date(warnings.action_cards_only_until) > new Date();
    const banned = warnings.banned;
    // Escalation ladder (mirrors Backend/server.py strike severities):
    // 0 = clear, 1 = warning, 2 = temporary pause, 3 = action-cards-only, 4+ = suspended.
    const tone = banned || strikes >= 3 || cardsOnly
      ? { bg: '#fef2f2', bd: '#fecaca', fg: '#b91c1c', ic: '#dc2626' }
      : strikes >= 1
        ? { bg: '#fff7ed', bd: '#fed7aa', fg: '#9a3412', ic: '#ea580c' }
        : { bg: '#f0fdf4', bd: '#bbf7d0', fg: '#166534', ic: '#16a34a' };
    const Icon = strikes >= 1 || banned || cardsOnly ? AlertTriangle : Shield;
    const status = banned
      ? 'Account suspended'
      : cardsOnly
        ? 'Restricted - action cards only'
        : strikes === 0
          ? 'Good standing'
          : `${strikes} active ${strikes === 1 ? 'strike' : 'strikes'}`;
    const consequence = banned
      ? 'Your account has been suspended for repeated policy violations. Contact support@ugcad.io to appeal.'
      : cardsOnly
        ? 'Free-text chat is temporarily disabled - you can only send structured offer/action cards until the restriction lifts.'
        : strikes === 0
          ? 'No policy strikes on your account. Keep chats on-platform and free of contact info to stay clear.'
          : strikes === 1
            ? 'You have 1 strike. A 2nd strike temporarily pauses your chat, a 3rd limits you to action cards only, and a 4th can suspend your account.'
            : strikes === 2
              ? 'You have 2 strikes and your chat may be paused. A 3rd strike limits you to action cards only, and a 4th can suspend your account.'
              : 'You are limited to action cards only. Any further violation can suspend your account.';
    return (
      <div style={{ border: `1px solid ${tone.bd}`, background: tone.bg, borderRadius: 14, padding: '16px 18px', margin: '4px 0 20px', display: 'flex', gap: 14, alignItems: 'flex-start' }}>
        <span style={{ color: tone.ic, flexShrink: 0, marginTop: 2 }}><Icon size={22} /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <strong style={{ color: tone.fg, fontSize: 15 }}>Account standing: {status}</strong>
            <span style={{ color: tone.fg, fontSize: 13, fontWeight: 700, background: '#fff', border: `1px solid ${tone.bd}`, borderRadius: 999, padding: '2px 10px' }}>
              {strikes} / 3 strikes
            </span>
          </div>
          <p style={{ margin: '8px 0 0', color: tone.fg, fontSize: 13, lineHeight: 1.55, opacity: 0.95 }}>{consequence}</p>
          {warnings.last_warning_at && strikes > 0 && (
            <p style={{ margin: '8px 0 0', color: tone.fg, fontSize: 12, opacity: 0.75 }}>
              Last strike: {new Date(warnings.last_warning_at).toLocaleString()}
            </p>
          )}
          {cardsOnly && (
            <p style={{ margin: '4px 0 0', color: tone.fg, fontSize: 12, opacity: 0.75 }}>
              Restriction lifts: {new Date(warnings.action_cards_only_until).toLocaleString()}
            </p>
          )}
        </div>
      </div>
    );
  };

  useEffect(() => {
    if (user?.role === 'business') {
      fetchBrandSettings();
    }
  }, [user?.role]);

  const fetchCreatorStats = async () => {
    try {
      const res = await axios.get(`${API}/campaigns?status=completed&creator_id=${user.id}`);
      const completedCampaigns = res.data || [];
      setCompletedWorks(completedCampaigns.length);
    } catch (error) {
      console.error('Failed to fetch creator stats:', error);
    }
  };

  const fetchBrandSettings = async () => {
    setBrandLoading(true);
    setBrandLoadError('');
    try {
      const [profileRes, companyRes, teamRes, billingRes, notificationsRes, summaryRes] = await Promise.all([
        axios.get(`${API}/business/settings/profile`),
        axios.get(`${API}/business/settings/company`),
        axios.get(`${API}/business/settings/team`),
        axios.get(`${API}/business/settings/billing`),
        axios.get(`${API}/business/settings/notifications`),
        axios.get(`${API}/business/settings/summary`)
      ]);
      setBrandProfile({ ...defaultBrandProfile, ...(profileRes.data || {}) });
      setCompany({ ...defaultCompany, ...(companyRes.data || {}) });
      setTeam({ ...defaultTeam, ...(teamRes.data || {}) });
      setBilling({ ...defaultBilling, ...(billingRes.data || {}) });
      setNotificationPrefs({ ...defaultNotifications, ...(notificationsRes.data || {}) });
      setSummary({ ...defaultSummary, ...(summaryRes.data || {}) });
    } catch (error) {
      setBrandLoadError(error?.response ? apiErrorMessage(error, 'Failed to load brand settings') : "You're offline. Check your connection and try again.");
    } finally {
      setBrandLoading(false);
    }
  };

  const saveBrandProfile = async () => {
    setLoading(true);
    try {
      const res = await axios.put(`${API}/business/settings/profile`, brandProfile);
      const savedProfile = { ...brandProfile, ...(res.data || {}) };
      setBrandProfile(savedProfile);
      setUser(current => current ? ({
        ...current,
        brand_name: savedProfile.brand_name || current.brand_name,
        business_name: savedProfile.brand_name || current.business_name,
        profile: {
          ...(current.profile || {}),
          business_name: savedProfile.brand_name || current.profile?.business_name,
          brand_name: savedProfile.brand_name || current.profile?.brand_name,
          contact_person: savedProfile.contact_person,
          work_email: savedProfile.work_email,
          phone_number: savedProfile.phone_number,
          website_url: savedProfile.website_url
        }
      }) : current);
      toast.success('Profile settings saved');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to save profile settings'));
    } finally {
      setLoading(false);
    }
  };

  const saveCompany = async () => {
    setLoading(true);
    try {
      const res = await axios.put(`${API}/business/settings/company`, company);
      setCompany({ ...company, ...(res.data || {}) });
      toast.success('Company details saved');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to save company details'));
    } finally {
      setLoading(false);
    }
  };

  const saveNotifications = async () => {
    setLoading(true);
    try {
      const res = await axios.put(`${API}/business/settings/notifications`, notificationPrefs);
      setNotificationPrefs({ ...notificationPrefs, ...(res.data || {}) });
      toast.success('Notification preferences saved');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to save notifications'));
    } finally {
      setLoading(false);
    }
  };

  const handleLogoUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setLogoUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await axios.post(`${API}/business/settings/logo`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const nextLogo = res.data.logo_url
        || res.data.brand_logo
        || res.data.photo_url
        || res.data.url
        || res.data.profile?.logo_url;
      if (!nextLogo) throw new Error('The server did not return the uploaded logo URL.');
      setBrandProfile(current => ({ ...current, logo_url: nextLogo }));
      if (user?.id) localStorage.removeItem(`ugc_brand_logo_removed:${user.id}`);
      setUser(current => current ? ({
        ...current,
        brand_logo: nextLogo,
        brand_logo_removed: false,
        profile: { ...(current.profile || {}), logo_url: nextLogo, brand_logo: nextLogo }
      }) : current);
      toast.success('Logo updated');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to upload logo'));
    } finally {
      setLogoUploading(false);
      event.target.value = '';
    }
  };

  const removeLogo = async () => {
    try {
      if (brandProfile.logo_url) {
        await axios.delete(`${API}/business/settings/logo`);
      }
      setBrandProfile(current => ({ ...current, logo_url: '' }));
      if (user?.id) localStorage.setItem(`ugc_brand_logo_removed:${user.id}`, '1');
      setUser(current => current ? ({
        ...current,
        brand_logo: '',
        brand_logo_removed: true,
        profile: { ...(current.profile || {}), logo_url: '', brand_logo: '' }
      }) : current);
      toast.success('Logo removed');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to remove logo'));
    }
  };

  const inviteMember = async () => {
    const email = inviteEmail.trim();
    if (!email) { toast.error('Enter an email to invite'); return; }
    setInviting(true);
    try {
      const res = await axios.post(`${API}/business/settings/team/invite`, { email, role: inviteRole });
      toast.success('Invitation sent');
      setInviteEmail('');
      setInviteRole('member');
      setInviteOpen(false);
      // The invite endpoint returns the fresh team payload, so no extra round-trip.
      setTeam({ ...defaultTeam, ...(res.data || {}) });
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to invite member'));
    } finally { setInviting(false); }
  };

  const removeMember = async (member) => {
    if (!member.id) { toast.error('Cannot remove this member'); return; }
    const what = member.status === 'invited' ? 'Cancel the invite for' : 'Remove';
    if (!window.confirm(`${what} ${member.name || member.email}?`)) return;
    try {
      const res = await axios.delete(`${API}/business/settings/team/${member.id}`);
      toast.success(member.status === 'invited' ? 'Invite cancelled' : 'Team member removed');
      setTeam({ ...defaultTeam, ...(res.data || {}) });
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to remove member'));
    }
  };

  const fetchUserData = async () => {
    try {
      const response = await axios.get(`${API}/auth/me`);
      setBio(response.data.bio || '');
      setDescription(response.data.description || '');
      setProfilePhoto(response.data.profile_photo || null);
      setGender(response.data.gender || '');
      // language can be stored as legacy string or new array — normalize to array
      const lang = response.data.language;
      if (Array.isArray(lang)) {
        setLanguages(lang.filter(Boolean));
      } else if (typeof lang === 'string' && lang.trim()) {
        setLanguages([lang]);
      } else {
        setLanguages([]);
      }
      setCountry(response.data.country || '');
      setAgeRange(response.data.age_range || '');
      const n = mergeNotif(response.data.notification_prefs);
      const p = mergePrivacy(response.data.privacy);
      setCreatorNotif(n); setSavedNotif(n);
      setPrivacy(p); setSavedPrivacy(p);
      setPrefsLoaded(true);
    } catch (error) {
      toast.error(error?.response ? 'Failed to load profile data' : "You're offline. Check your connection and try again.");
    }
  };

  // Read the real 2FA state from the backend (Python is the source of truth).
  const check2FAStatus = async () => {
    try {
      const { data } = await axios.get(`${API}/profile/2fa/status`);
      setTwoFAEnabled(!!data.enabled);
    } catch { /* leave default */ }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Image too large. Maximum 2MB allowed.');
      return;
    }

    setUploadingPhoto(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await axios.post(`${API}/profile/upload-photo`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setProfilePhoto(response.data.photo_url);
      setUser({ ...user, profile_photo: response.data.photo_url });
      toast.success('Profile photo updated!');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to upload photo'));
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleBannerUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Choose a JPG, PNG or WebP image.');
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image too large. Maximum 5MB allowed.');
      return;
    }
    setUploadingBanner(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await axios.post(`${API}/profile/upload-banner`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const url = res.data?.banner;
      if (!url) { toast.error('Banner upload failed.'); return; }
      const fullUrl = url.startsWith('http') ? url : `${BACKEND_URL}${url}`;
      setProfileBanner(fullUrl);
      setUser(current => ({ ...current, banner: fullUrl }));
      toast.success('Banner image updated!');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to upload banner'));
    } finally {
      setUploadingBanner(false);
      e.target.value = '';
    }
  };

  const handleUpdateProfile = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('bio', bio || '');
      params.set('description', description || '');
      params.set('gender', gender || '');
      params.set('country', country || '');
      params.set('age_range', ageRange || '');
      // Send each language as a separate `language` query param so backend can collect as List[str]
      (languages || []).forEach((l) => params.append('language', l));
      const saved = await axios.put(`${API}/profile/update-info?${params.toString()}`);
      setUser({ ...user, bio, description, gender, language: languages, country, age_range: ageRange, ...(saved.data?.approval_status ? { approval_status: saved.data.approval_status } : {}) });
      toast.success('Profile updated successfully!');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to update profile'));
    } finally {
      setLoading(false);
    }
  };

  const toggleLanguage = (lang) => {
    setLanguages((prev) => prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang]);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }

    if (newPassword.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }

    setLoading(true);
    try {
      // JSON body, not the query string: passwords in a URL end up in server and proxy logs.
      await axios.post(`${API}/profile/change-password`, { old_password: oldPassword, new_password: newPassword });
      toast.success('Password changed successfully!');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to change password'));
    } finally {
      setLoading(false);
    }
  };

  // Ask the backend to generate a secret + QR (stored server-side, not yet enabled).
  const handleSetup2FA = async () => {
    setLoading(true);
    try {
      const { data } = await axios.post(`${API}/profile/2fa/setup`);
      setSecret(data.secret || '');
      setQrCode(data.qr_code || '');   // already a data: URI from the backend
      setShowQR(true);
      toast.success('Scan the QR code with your authenticator app');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to setup 2FA'));
    } finally {
      setLoading(false);
    }
  };

  // Verify the 6-digit code with the backend, which enables 2FA on success.
  const handleVerify2FA = async () => {
    if (!verificationCode || verificationCode.length !== 6) {
      toast.error('Please enter a valid 6-digit code');
      return;
    }
    setLoading(true);
    try {
      await axios.post(`${API}/profile/2fa/verify?token=${encodeURIComponent(verificationCode)}`);
      toast.success('2FA enabled successfully!');
      setTwoFAEnabled(true);
      setShowQR(false);
      setVerificationCode('');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Invalid verification code'));
    } finally {
      setLoading(false);
    }
  };

  const handleDisable2FA = async () => {
    if (!disablePassword) {
      toast.error('Please enter your password');
      return;
    }
    setLoading(true);
    try {
      // Backend re-checks the account password before disabling.
      await axios.post(`${API}/profile/2fa/disable?password=${encodeURIComponent(disablePassword)}`);
      toast.success('2FA disabled successfully');
      setTwoFAEnabled(false);
      setDisablePassword('');
      setShowQR(false);
      setSecret('');
      setQrCode('');
    } catch (error) {
      toast.error(apiErrorMessage(error, 'Failed to disable 2FA'));
    } finally {
      setLoading(false);
    }
  };

  const displayName = user?.nickname || user?.full_name || user?.email || 'Settings';

  const navItems = user?.role === 'business'
    ? [
      { name: 'Brand Dashboard', icon: LayoutDashboard, action: () => navigate('/dashboard/business') },
      { name: 'Post a Campaign', icon: FileCheck, action: () => navigate('/dashboard/business/post-brief') },
      { name: 'All Campaigns', icon: Briefcase, action: () => navigate('/dashboard/business/all-campaigns') },
      { name: 'Creator Bids', icon: User, action: () => navigate('/dashboard/business/pending-bids') },
      { name: 'Browse Creator', icon: Search, action: () => navigate('/dashboard/business/browse-creator') },
      { name: 'Work Review', icon: FileCheck, action: () => navigate('/dashboard/business/work-review') },
      { name: 'Messages', icon: MessageSquare, action: () => navigate('/messages') },
      { name: 'Manage Shipment', icon: Package, action: () => navigate('/dashboard/business/shipments') },
      { name: 'Wallet', icon: Wallet, action: () => navigate('/dashboard/business/wallet') },
      { name: 'Settings', icon: Settings, action: () => navigate('/settings'), active: true }
    ]
    : [
      { name: 'Dashboard', icon: LayoutDashboard, action: () => navigate('/dashboard/creator') },
      { name: 'My Active Work', icon: Zap, action: () => navigate('/my-active-work') },
      { name: 'Reviews', icon: Star, action: () => navigate('/reviews') },
      { name: 'Portfolio', icon: User, action: () => navigate('/portfolio') },
      { name: 'Browse Campaigns', icon: Briefcase, action: () => navigate('/browse-briefs') },
      { name: 'My Deals', icon: FileCheck, action: () => navigate('/my-deals') },
      { name: 'Messages', icon: MessageSquare, action: () => navigate('/messages') },
      { name: 'Payout', icon: IndianRupee, action: () => navigate('/withdrawal') },
      { name: 'Settings', icon: Settings, action: () => navigate('/settings'), active: true }
    ];

  const logoSrc = brandProfile.logo_url?.startsWith('http')
    ? brandProfile.logo_url
    : brandProfile.logo_url
      ? `${BACKEND_URL}${brandProfile.logo_url}`
      : '';
  const googlePhotoSuppressed = Boolean(user?.brand_logo_removed)
    || (user?.id && localStorage.getItem(`ugc_brand_logo_removed:${user.id}`) === '1');
  const existingBrandPhoto = user?.profile_photo || user?.brand_logo || user?.profile_picture || '';
  const brandHeaderImage = logoSrc || (!googlePhotoSuppressed && existingBrandPhoto
    ? (existingBrandPhoto.startsWith('http') ? existingBrandPhoto : `${BACKEND_URL}${existingBrandPhoto}`)
    : '');

  const renderBrandField = (label, value, onChange, props = {}) => (
    <label className={props.full ? 'bs-field bs-full' : 'bs-field'}>
      <span>{label}</span>
      {props.options ? (
        <select value={value || ''} onChange={(event) => onChange(event.target.value)} disabled={props.disabled}>
          <option value="">{props.placeholder || 'Select…'}</option>
          {/* Keep a legacy/custom value visible even if it isn't in the list. */}
          {value && !props.options.includes(value) && <option value={value}>{value}</option>}
          {props.options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
        </select>
      ) : props.textarea ? (
        <textarea value={value || ''} onChange={(event) => onChange(event.target.value)} rows={props.rows || 3} />
      ) : (
        <input
          type={props.type || 'text'}
          value={value || ''}
          onChange={(event) => onChange(props.numeric ? event.target.value.replace(/[^0-9]/g, '') : event.target.value)}
          disabled={props.disabled}
          placeholder={props.placeholder}
          inputMode={props.numeric ? 'numeric' : undefined}
        />
      )}
    </label>
  );

  const renderBrandPanel = () => {
    if (brandLoading) {
      return <div className="bs-card bs-loading"><RefreshCw size={20} /> Loading settings...</div>;
    }

    if (brandLoadError) {
      return (
        <section className="bs-card bs-loading" role="alert" style={{ flexDirection: 'column', gap: 12 }}>
          <span>{brandLoadError}</span>
          <button type="button" className="bs-primary" onClick={fetchBrandSettings}>Retry</button>
        </section>
      );
    }

    if (brandTab === 'profile') {
      return (
        <section className="bs-card">
          <div className="bs-card-head">
            <span className="bs-profile-head-icon"><User size={20} /></span>
            <div>
              <h2>Profile Settings</h2>
              <p>Update your basic brand information and workspace presence</p>
            </div>
            <div className="bs-profile-head-media">
              <label className="bs-profile-head-logo">
                {brandHeaderImage ? <img src={brandHeaderImage} alt="Brand logo" /> : <strong>{getInitial(brandProfile.brand_name || displayName)}</strong>}
                <input type="file" accept="image/*" onChange={handleLogoUpload} />
              </label>
              {brandHeaderImage && (
                <button type="button" onClick={removeLogo} disabled={logoUploading}>
                  {logoUploading ? 'Uploading...' : 'Remove Logo'}
                </button>
              )}
            </div>
          </div>
          <div className="bs-card-body">
                  <div className="ps-form-group">
                    <label>Banner Image</label>
                    <div className="ps-banner-upload">
                      <div
                        className="ps-banner-preview"
                        style={{ cursor: 'pointer' }}
                        onClick={() => bannerInputRef.current?.click()}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') bannerInputRef.current?.click(); }}
                      >
                        {profileBanner ? (
                          <img src={profileBanner.startsWith('http') ? profileBanner : `${BACKEND_URL}${profileBanner}`} alt="Banner" />
                        ) : (
                          <div className="ps-banner-placeholder"><Camera size={28} /> Add a banner</div>
                        )}
                      </div>
                      <div className="ps-photo-actions">
                        <input
                          ref={bannerInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleBannerUpload}
                          id="banner-upload"
                          style={{ display: 'none' }}
                        />
                        <button
                          type="button"
                          className="ps-upload-btn"
                          onClick={() => bannerInputRef.current?.click()}
                          disabled={uploadingBanner}
                        >
                          {uploadingBanner ? 'Uploading...' : (profileBanner ? 'Change Banner' : 'Upload Banner')}
                        </button>
                        <p className="ps-hint">Wide cover image. JPG, PNG or WebP. Max 5MB.</p>
                      </div>
                    </div>
                  </div>

          </div>
          <div className="bs-card-body bs-profile-grid">
            <div className="bs-logo-block">
              <label className="bs-logo-box">
                {logoSrc ? <img src={logoSrc} alt="Brand logo" /> : <strong>{getInitial(brandProfile.brand_name || displayName)}</strong>}
                <input type="file" accept="image/*" onChange={handleLogoUpload} />
              </label>
              {/* The box itself was the only (invisible) way to upload: say it. */}
              <label className="bs-logo-cta">
                {logoUploading ? 'Uploading...' : logoSrc ? 'Change logo' : 'Upload logo'}
                <input type="file" accept="image/*" onChange={handleLogoUpload} disabled={logoUploading} hidden />
              </label>
            </div>
            <div className="bs-form-grid">
              {renderBrandField('Brand Name', brandProfile.brand_name, value => setBrandProfile(current => ({ ...current, brand_name: value })))}
              {renderBrandField('Contact Person', brandProfile.contact_person, value => setBrandProfile(current => ({ ...current, contact_person: value })))}
              {renderBrandField('Work Email', brandProfile.work_email, value => setBrandProfile(current => ({ ...current, work_email: value })), { type: 'email' })}
              {renderBrandField('Phone Number', brandProfile.phone_number, value => setBrandProfile(current => ({ ...current, phone_number: typedPhone(value) })), { type: 'tel', placeholder: '9876543210' })}
              {renderBrandField('Website URL', brandProfile.website_url, value => setBrandProfile(current => ({ ...current, website_url: value })), { full: true, placeholder: 'https://yourbrand.com' })}
            </div>
          </div>
          <div className="bs-card-actions">
            <button type="button" className="bs-ghost" onClick={fetchBrandSettings} disabled={loading}>Cancel</button>
            <button type="button" className="bs-primary" onClick={saveBrandProfile} disabled={loading}>{loading ? 'Saving...' : 'Save Changes'}</button>
          </div>
        </section>
      );
    }

    if (brandTab === 'company') {
      return (
        <section className="bs-card">
          <div className="bs-card-head">
            <span><Building2 size={20} /></span>
            <div>
              <h2>Company Details</h2>
              <p>Official information for billing, verification, and legal compliance</p>
            </div>
          </div>
          <div className="bs-card-body bs-form-grid">
            {renderBrandField('Business Type', company.business_type, value => setCompany(current => ({ ...current, business_type: value })), { options: BUSINESS_TYPES, placeholder: 'Select business type' })}
            {renderBrandField('GST Number', company.gst_number, value => setCompany(current => ({ ...current, gst_number: value })))}
            {renderBrandField('Business Category', company.business_category, value => setCompany(current => ({ ...current, business_category: value })), { options: BUSINESS_CATEGORIES, placeholder: 'Select category' })}
            {renderBrandField('Country', company.country, value => setCompany(current => ({ ...current, country: value })))}
            {renderBrandField('Billing Address', company.billing_address, value => setCompany(current => ({ ...current, billing_address: value })), { full: true, textarea: true })}
            {renderBrandField('City', company.city, value => setCompany(current => ({ ...current, city: value })))}
            {renderBrandField('State', company.state, value => setCompany(current => ({ ...current, state: value })), { options: INDIAN_STATES, placeholder: 'Select state' })}
            {renderBrandField('Pincode', company.pincode, value => setCompany(current => ({ ...current, pincode: String(value || '').replace(/\D/g, '').slice(0, 6) })), { placeholder: '6-digit pincode' })}
          </div>
          <div className="bs-card-actions">
            <button type="button" className="bs-primary dark" onClick={saveCompany} disabled={loading}>{loading ? 'Saving...' : 'Save Company Details'}</button>
          </div>
        </section>
      );
    }

    if (brandTab === 'team') {
      // Only the workspace owner or a team admin can invite / remove.
      const canManage = ['owner', 'admin'].includes(user?.team_role || 'owner');
      return (
        <section className="bs-card">
          <div className="bs-card-head">
            <span><Users size={20} /></span>
            <div>
              <h2>Team Members</h2>
              <p>Invite coworkers to your brand workspace. They log in with their own password and share your campaigns, deals and wallet - their access depends on the role you give them.</p>
            </div>
            {canManage && (
              <button type="button" className="bs-primary small" onClick={() => setInviteOpen(true)}>
                <UserPlus size={16} /> Invite Member
              </button>
            )}
          </div>

          {inviteOpen && (
            <InviteModal
              email={inviteEmail}
              setEmail={setInviteEmail}
              role={inviteRole}
              setRole={setInviteRole}
              inviting={inviting}
              onSubmit={inviteMember}
              onClose={() => setInviteOpen(false)}
            />
          )}

          <div className="bs-team-table">
            <div className="bs-team-row bs-team-head"><span>Member</span><span>Role</span><span>Status</span><span>Actions</span></div>
            {(team.members || []).map(member => {
              const isYou = String(member.id) === String(user?.id);
              return (
              <div className="bs-team-row" key={member.id || member.email}>
                <div className="bs-member">
                  {member.avatar_url
                    ? <img src={member.avatar_url.startsWith('http') ? member.avatar_url : `${BACKEND_URL}${member.avatar_url}`} alt={member.name} />
                    : <i>{teamInitial(member.name || member.email)}</i>}
                  <div>
                    <strong>{(member.name || member.email).replace(/^@/, '')}{isYou && <span className="bs-you">You</span>}</strong>
                    <small>{member.email}</small>
                  </div>
                </div>
                <span><span className={`bs-role role-${member.role}`}>{member.role}</span></span>
                <span className={`bs-status status-${member.status}`}><b /> {member.status === 'invited' ? 'Invited' : member.status === 'inactive' ? 'Inactive' : 'Active'}</span>
                {canManage && !member.is_owner
                  ? <button type="button" className="bs-icon-only" title={member.status === 'invited' ? 'Cancel invite' : 'Remove member'} onClick={() => removeMember(member)}><Trash2 size={18} /></button>
                  : <span className="bs-lock-note">{member.is_owner ? 'Owner' : ''}</span>}
              </div>
            );})}
          </div>
          <p className="bs-seat-note">Workspace: <strong>{team.seats_used || team.members?.length || 0} / {team.seat_limit || 10} seats used.</strong></p>
        </section>
      );
    }

    if (brandTab === 'billing') {
      const used = Number(billing.monthly_budget_used || 0);
      const limit = Number(billing.monthly_budget_limit || 0);
      const percent = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
      return (
        <section className="bs-card">
          <div className="bs-card-head">
            <span><CreditCard size={20} /></span>
            <div>
              <h2>Billing & Subscription</h2>
              <p>Manage your current plan, payment methods, and view billing history</p>
            </div>
          </div>
          <div className="bs-card-body">
            <div className="bs-ws-row">
              <div className="bs-ws-item"><small>Active Plan</small><strong>{summary.active_plan || billing.plan_name || 'Pro'}</strong><button type="button" className="bui-set-planlink" onClick={() => navigate('/dashboard/business/plans')}>See plans →</button></div>
              <div className="bs-ws-item"><small>Wallet</small><strong>{money(summary.wallet_balance)}</strong></div>
              <div className="bs-ws-item"><small>Team Count</small><strong>{summary.team_count || team.members?.length || 0} Members</strong></div>
            </div>
            <div className="bs-billing-grid bs-billing-grid--single">
              <div className="bs-budget-card">
                <div><strong>Monthly Campaign Budget Progress</strong><b>{money(used)} / {money(limit)}</b></div>
                <span><i style={{ width: `${percent}%` }} /></span>
                <p>{percent}% of budget used this month <em><CheckCircle size={14} /> Normal usage</em></p>
              </div>
            </div>
            <div className="bs-billing-tabs">
              {/* Both were dead buttons. The Wallet page is the billing hub — it holds
                  the full transaction history and the recharge / payment-gateway section. */}
              <button type="button" onClick={() => navigate('/dashboard/business/wallet?view=history')}><RefreshCw size={16} /> Billing History</button>
              <button type="button" onClick={() => navigate('/dashboard/business/wallet?view=recharge')}><CreditCard size={16} /> Payment Methods</button>
            </div>
          </div>
        </section>
      );
    }

    if (brandTab === 'notifications') {
      const rows = [
        ['new_creator_applications', 'New Creator Applications', 'Alert when a creator applies to your brief', Users],
        ['deal_status_updates', 'Deal Status Updates', 'Milestone changes and content delivery alerts', RefreshCw],
        ['payment_escrow_alerts', 'Payment & Escrow Alerts', 'Wallet recharges and escrow lock notifications', IndianRupee],
        ['direct_messages', 'Direct Messages', 'Instant alerts for new chat messages from creators', MessageSquare],
        ['weekly_workspace_reports', 'Weekly Workspace Reports', 'Summarized digest of your campaign performance', FileText]
      ];
      return (
        <section className="bs-card">
          <div className="bs-card-head">
            <span><Bell size={20} /></span>
            <div>
              <h2>Notification Settings</h2>
              <p>Configure how and when you want to be notified about workspace activities</p>
            </div>
          </div>
          <div className="bs-toggle-list">
            {rows.map(([key, title, desc, Icon]) => (
              <div className="bs-toggle-row" key={key}>
                <span><Icon size={20} /></span>
                <div><strong>{title}</strong><p>{desc}</p></div>
                <button
                  type="button"
                  className={notificationPrefs[key] ? 'is-on' : ''}
                  onClick={() => setNotificationPrefs(current => ({ ...current, [key]: !current[key] }))}
                  aria-label={`Toggle ${title}`}
                />
              </div>
            ))}
          </div>
          <div className="bs-card-actions">
            <button type="button" className="bs-primary" onClick={saveNotifications} disabled={loading}>{loading ? 'Saving...' : 'Save Preferences'}</button>
          </div>
        </section>
      );
    }

    if (brandTab === 'privacy') {
      return (
        <section className="bs-card">
          <div className="bs-card-head">
            <span><Shield size={20} /></span>
            <div>
              <h2>Privacy &amp; Security</h2>
              <p>Control who can see and reach your workspace</p>
            </div>
          </div>
          {renderAccountStanding()}
          <div className="bs-toggle-list">
            {/* Earnings are a creator thing; a brand has nothing to show. */}
            {BRAND_PRIVACY_ROWS.map(([key, title, desc, Icon]) => (
              <div className="bs-toggle-row" key={key}>
                <span><Icon size={20} /></span>
                <div><strong>{title}</strong><p>{desc}</p></div>
                <button
                  type="button"
                  className={privacy[key] ? 'is-on' : ''}
                  onClick={() => setPrivacy((c) => ({ ...c, [key]: !c[key] }))}
                  aria-label={`Toggle ${title}`}
                />
              </div>
            ))}
          </div>
          <div className="bs-card-actions">
            <button type="button" className="bs-primary" onClick={savePrivacy}>Save Privacy Settings</button>
          </div>
          <div className="bs-legal">
            <h3>Legal &amp; Policies</h3>
            {LEGAL_DOCS.map((d) => (
              <button type="button" key={d.name} className="bs-legal-row" onClick={() => setLegalDoc(d)}>
                <span className="bs-legal-ic"><d.icon size={18} /></span>
                <div><strong>{d.name}</strong><p>{d.desc}</p></div>
                <ChevronRight size={17} />
              </button>
            ))}
          </div>
          <div className="bs-danger">
            <h3>Account Closure</h3>
            <div className="bs-danger-row">
              <div><strong>Deactivate account</strong><p>Temporarily hide your workspace. Reactivate anytime by logging back in.</p></div>
              <button type="button" className="bs-danger-outline" onClick={handleDeactivate}>Deactivate</button>
            </div>
            <div className="bs-danger-row">
              <div><strong>Close account permanently</strong><p>Permanently remove your account and all workspace data. This can’t be undone.</p></div>
              <button type="button" className="bs-danger-solid" onClick={handleDeleteAccount}><Trash2 size={16} /> Close Account</button>
            </div>
          </div>
        </section>
      );
    }

    if (brandTab === 'follow') {
      return (
        <section className="bs-card">
          <div className="bs-card-head">
            <span><Heart size={20} /></span>
            <div>
              <h2>Follow us</h2>
              <p>Stay updated with UGCad.io on social media</p>
            </div>
          </div>
          <div className="bs-social-grid">
            {SOCIAL_LINKS.map((s) => {
              const inner = (
                <>
                  <span className="bs-social-ic" style={{ background: s.color }}>
                    {s.icon
                      ? <s.icon size={22} />
                      : <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" clipRule="evenodd" d={s.path} /></svg>}
                  </span>
                  <div><strong>{s.name}{s.comingSoon ? ' (Coming soon)' : ''}</strong><small>{s.handle}</small></div>
                </>
              );
              return s.comingSoon
                ? <div key={s.name} className="bs-social-card is-soon">{inner}</div>
                : <a key={s.name} className="bs-social-card" href={s.url} target="_blank" rel="noreferrer">{inner}</a>;
            })}
          </div>
        </section>
      );
    }

    return (
      <section className="bs-card">
        <div className="bs-card-head">
          <span><Lock size={20} /></span>
          <div>
            <h2>Security Settings</h2>
            <p>Manage password and two-factor authentication for your workspace</p>
          </div>
        </div>
        <div className="bs-security-grid">
          <form onSubmit={handleChangePassword} className="bs-security-box">
            <h3>Change Password</h3>
            <input type="password" autoComplete="current-password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} placeholder="Current password" required />
            <input type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password (min 8 characters)" required />
            <input type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm password" required />
            <button type="submit" className="bs-primary" disabled={loading}>{loading ? 'Saving...' : 'Update Password'}</button>
          </form>
          <div className="bs-security-box">
            <h3>Two-Factor Authentication</h3>
            <p>{twoFAEnabled ? '2FA is enabled for this account.' : 'Add an extra layer of security with an authenticator app.'}</p>
            {!twoFAEnabled ? (
              // Hidden while the QR is open: pressing it again made a NEW secret, so the code just scanned stopped working.
              !showQR && <button type="button" className="bs-primary" onClick={handleSetup2FA} disabled={loading}>Setup 2FA</button>
            ) : (
              <>
                <input type="password" value={disablePassword} onChange={(e) => setDisablePassword(e.target.value)} placeholder="Password to disable" />
                <button type="button" className="bs-ghost danger" onClick={handleDisable2FA} disabled={loading}>Disable 2FA</button>
              </>
            )}
            {showQR && (
              <form className="bs-qr" onSubmit={(e) => { e.preventDefault(); handleVerify2FA(); }}>
                <ol className="bs-qr-steps">
                  <li>Open Google Authenticator (or any authenticator app) and scan this code.</li>
                  <li>Type the 6-digit code it shows and press Verify.</li>
                </ol>
                <img src={qrCode} alt="2FA QR code" />
                {secret && <p className="bs-qr-key">Can&apos;t scan? Enter this key in the app: <code>{secret}</code></p>}
                <input inputMode="numeric" autoComplete="one-time-code" value={verificationCode} onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" aria-label="6-digit code" />
                <button type="submit" className="bs-primary" disabled={loading}>{loading ? 'Verifying...' : 'Verify'}</button>
                <button type="button" className="bs-ghost" onClick={() => { setShowQR(false); setVerificationCode(''); }}>Cancel</button>
              </form>
            )}
          </div>
        </div>
      </section>
    );
  };

  // Home cards for the brand settings (design board 17): every line is read from the loaded settings, nothing invented.
  const notifOn = ['new_creator_applications', 'deal_status_updates', 'payment_escrow_alerts', 'direct_messages', 'weekly_workspace_reports'].filter((k) => notificationPrefs[k]).length;
  const pendingInvites = (team.members || []).filter((m) => m.status === 'invited').length;
  const brandHomeCards = BRAND_TABS.map((tab) => {
    const c = { id: tab.id, icon: tab.icon, title: tab.label, badge: '', lines: [], cta: 'Open' };
    if (tab.id === 'profile') {
      c.title = 'Brand profile'; c.cta = 'Edit profile';
      c.lines = [[brandProfile.brand_name, brandProfile.website_url].filter(Boolean).join(' · ') || 'Add your brand name', 'Logo and contact details'];
    } else if (tab.id === 'company') {
      c.title = 'Company & GST'; c.cta = 'Edit details';
      c.lines = [[company.business_type, company.city].filter(Boolean).join(' · ') || 'Business type not set', company.gst_number ? `GSTIN ${company.gst_number}` : 'GSTIN not added'];
    } else if (tab.id === 'team') {
      c.title = 'Team'; c.cta = 'Manage team';
      c.badge = pendingInvites ? `${pendingInvites} pending` : '';
      c.lines = [`${team.seats_used || team.members?.length || 0} of ${team.seat_limit || 10} seats used`, pendingInvites ? `${pendingInvites} invite${pendingInvites === 1 ? '' : 's'} waiting` : 'No invites waiting'];
    } else if (tab.id === 'billing') {
      c.title = 'Billing & plan'; c.cta = 'View billing';
      c.lines = [`Wallet ${money(summary.wallet_balance)} · fee ${billing.commission_rate}%`, `${money(billing.monthly_budget_used)} spent this month`];
    } else if (tab.id === 'notifications') {
      c.title = 'Email alerts'; c.cta = 'Choose alerts';
      c.lines = [`${notifOn} of 5 alerts on`, `Weekly report ${notificationPrefs.weekly_workspace_reports ? 'on' : 'off'}`];
    } else if (tab.id === 'privacy') {
      c.cta = 'Review privacy';
      c.lines = [warnings ? ((warnings.warning_count || 0) === 0 ? 'Good standing · 0 warnings' : `${warnings.warning_count} active warning${warnings.warning_count === 1 ? '' : 's'}`) : 'Visibility and who can reach you', 'Legal policies and account closure'];
    } else if (tab.id === 'security') {
      c.title = 'Login & security'; c.cta = 'Secure account';
      c.badge = twoFAEnabled ? '' : 'Turn on 2FA';
      c.lines = ['Password and two-step login', `Two-step login ${twoFAEnabled ? 'on' : 'off'}`];
    } else {
      c.cta = 'See channels';
      c.lines = ['UGCad.io on social media', 'Stay updated with product news'];
    }
    return c;
  });

  // Creator home (design board C18): grouped cards; every row opens a real section or page. Only live values are shown.
  const openCreatorSection = (tab, focus = 'all') => {
    setCreatorFocus(focus);
    setActiveTab(tab);
    setCreatorDetailOpen(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };
  const KYC_LABEL = { verified: 'Verified', pending: 'Under review', rejected: 'Needs attention', not_submitted: 'Not verified yet' };
  const creatorNotifOn = CREATOR_NOTIF_ROWS.filter(([key]) => creatorNotif[key]).length;
  const strikeCount = warnings?.warning_count || 0;
  const creatorHomeGroups = [
    { title: 'Account', rows: [
      { icon: User, title: 'Profile & photo', sub: displayName, go: () => navigate('/profile') },
      { icon: Mail, title: 'Email', sub: user?.email || '' },
      { icon: Lock, title: 'Password & two-step login', sub: `Two-step login ${twoFAEnabled ? 'on' : 'off'}`, go: () => openCreatorSection('privacy', 'security') },
    ] },
    { title: 'Money', rows: [
      { icon: Wallet, title: 'Earnings & payouts', sub: 'Balance, withdrawals and payout method', go: () => navigate('/withdrawal') },
      { icon: BadgeCheck, title: 'Identity verification (KYC)', sub: KYC_LABEL[user?.kyc?.status || 'not_submitted'] || 'Not verified yet', go: () => navigate('/kyc') },
    ] },
    { title: 'Alerts', rows: [
      { icon: Bell, title: 'Notification preferences', sub: prefsLoaded ? `${creatorNotifOn} of ${CREATOR_NOTIF_ROWS.length} alerts on` : 'Choose what you hear about', go: () => openCreatorSection('notifications') },
    ] },
    { title: 'Privacy & legal', rows: [
      { icon: Shield, title: 'Privacy & account standing', sub: warnings ? (strikeCount === 0 ? 'Good standing · 0 strikes' : `${strikeCount} active ${strikeCount === 1 ? 'strike' : 'strikes'}`) : 'Who can see and message you', go: () => openCreatorSection('privacy', 'standing') },
      { icon: ScrollText, title: 'Legal & policies', sub: 'Terms, privacy policy, creator agreement', go: () => openCreatorSection('privacy', 'legal') },
      { icon: UserX, title: 'Deactivate or delete account', sub: 'Hide or permanently remove your account', go: () => openCreatorSection('privacy', 'account') },
    ] },
    { title: 'Help & account', rows: [
      { icon: Heart, title: 'Follow UGCad.io', sub: 'Product news on social media', go: () => openCreatorSection('follow') },
      { icon: LogOut, title: 'Log out', sub: user?.email || '', go: logout },
    ] },
  ];

  if (user?.role === 'business') {
    return (
      <BrandTopNavLayout>
        <div className="bui-main bui-main--tight bui-set">
          {/* Header shares the row with search + bell (was: an empty search row, then this, pushing every tab down). */}
          <BrandPageHead lead={brandDetailOpen ? (
            <button type="button" className="bui-set-back" onClick={() => setBrandDetailOpen(false)}>
              <ChevronLeft size={18} /> All settings
            </button>
          ) : (
          <div className="bui-set-head">
            <span className="bui-set-logo">
              {brandHeaderImage ? <img src={brandHeaderImage} alt="" /> : getInitial(brandProfile.brand_name || displayName)}
            </span>
            <div>
              <h1 className="bui-h1">Settings</h1>
              <div className="bui-set-who">
                {[brandProfile.brand_name || displayName, user?.email, (user?.team_role || 'owner').replace(/^./, (c) => c.toUpperCase()), summary.active_plan || billing.plan_name].filter(Boolean).join(' · ')}
              </div>
            </div>
          </div>
          )} />
          <button type="button" className="bui-btn bui-btn--ghost" onClick={() => navigate('/support')}>My support tickets</button>
          {brandDetailOpen ? (
            <div className="bui-set-detail">
              {renderBrandPanel()}
            </div>
          ) : (brandLoading || brandLoadError) ? renderBrandPanel() : (
            <div className="bui-set-grid">
              {brandHomeCards.map((card) => (
                <button key={card.id} type="button" className="bui-set-card" onClick={() => { setBrandTab(card.id); setBrandDetailOpen(true); window.scrollTo({ top: 0, behavior: 'auto' }); }}>
                  <span className="bui-set-card-top">
                    <span className="bui-set-card-ic"><card.icon size={20} /></span>
                    <span className="bui-set-card-t">{card.title}</span>
                    {card.badge && <span className="bui-set-badge">{card.badge}</span>}
                  </span>
                  <span className="bui-set-card-lines">{card.lines.map((line) => <span key={line}>{line}</span>)}</span>
                  <span className="bui-set-card-cta">{card.cta} →</span>
                </button>
              ))}
            </div>
          )}
        </div>
        {legalDoc && (
          <div className="ps-legal-overlay" onClick={() => setLegalDoc(null)}>
            <div className="ps-legal-modal" onClick={(e) => e.stopPropagation()}>
              <div className="ps-legal-modal-head">
                <span className="ps-legal-modal-ic"><legalDoc.icon size={20} /></span>
                <div className="ps-legal-modal-title"><h3>{legalDoc.name}</h3><small>Last updated: {legalDoc.updated}</small></div>
                <button type="button" className="ps-legal-modal-x" onClick={() => setLegalDoc(null)} aria-label="Close">✕</button>
              </div>
              <div className="ps-legal-modal-body">
                <LegalSections doc={legalDoc} wrapProps={{ className: 'ps-legal-modal-sec' }} />
                {!legalDoc.full && <p className="ps-legal-modal-foot">This summary is provided for your convenience and may be updated from time to time.</p>}
              </div>
            </div>
            <style>{`
              .ps-legal-overlay{position:fixed;inset:0;z-index:1400;background:rgba(15,22,58,.5);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:max(20px,env(safe-area-inset-top)) max(20px,env(safe-area-inset-right)) max(20px,env(safe-area-inset-bottom)) max(20px,env(safe-area-inset-left))}
              .ps-legal-modal{width:min(560px,100%);max-height:86vh;max-height:calc(100dvh - 40px);display:flex;flex-direction:column;background:#fff;border-radius:20px;box-shadow:0 30px 70px -20px rgba(15,22,58,.5);animation:psLegalIn .2s ease}
              .ps-legal-modal-head{display:flex;align-items:center;gap:13px;padding:18px 20px;border-bottom:1px solid #eef0f6}
              .ps-legal-modal-ic{width:44px;height:44px;flex:none;border-radius:13px;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,#5b6bff,#6d7bff)}
              .ps-legal-modal-title{flex:1;min-width:0}
              .ps-legal-modal-title h3{margin:0;font-family:var(--font-head,'Plus Jakarta Sans',sans-serif);font-size:18px;color:#15163a}
              .ps-legal-modal-title small{color:#9296ba;font-size:12.5px}
              .ps-legal-modal-x{flex:none;width:44px;height:44px;border:none;background:#f1f3fa;color:#15163a;border-radius:10px;cursor:pointer;font-size:15px}
              .ps-legal-modal-x:hover{background:#e7eaf5}
              .ps-legal-modal-body{padding:20px;overflow-y:auto}
              .ps-legal-modal-sec{margin-bottom:16px}
              .ps-legal-modal-sec h4{margin:0 0 5px;font-size:14.5px;font-weight:800;color:#15163a}
              .ps-legal-modal-sec p{margin:0;color:#585c7e;font-size:14px;line-height:1.65}
              .ps-legal-modal-foot{margin:8px 0 0;color:#9296ba;font-size:12.5px;font-style:italic}
            `}</style>
          </div>
        )}
        {renderAccountActionCard()}
      </BrandTopNavLayout>
    );
  }

  return (
    <CreatorTopNavLayout>
      <div className="cui-set">
      {!creatorDetailOpen && <CreatorPageHead title="Settings" subtitle="Your account, alerts, money and privacy." hideSearch />}
      <div className={`ps-content ${isMobile && creatorDetailOpen && activeTab === 'profile' ? 'ps-content-profile-full' : ''}`}>
          <div className="ps-container">
            {!creatorDetailOpen ? (
              <div className="cui-set-grid">
                {creatorHomeGroups.map((group) => (
                  <section key={group.title} className="cui-set-card">
                    <h2>{group.title}</h2>
                    {group.rows.map((row) => {
                      const inner = (
                        <>
                          <span className="cui-set-ic"><row.icon size={18} /></span>
                          <span className="cui-set-txt"><strong>{row.title}</strong>{row.sub ? <small>{row.sub}</small> : null}</span>
                          {row.go ? <ChevronRight size={18} className="cui-set-chev" /> : null}
                        </>
                      );
                      return row.go
                        ? <button key={row.title} type="button" className="cui-set-row" onClick={row.go}>{inner}</button>
                        : <div key={row.title} className="cui-set-row is-static">{inner}</div>;
                    })}
                  </section>
                ))}
              </div>
            ) : (
              <>
                <div className={`ps-panel ${isMobile && activeTab === 'profile' ? 'ps-panel-profile-full' : ''}`}>
                  <button type="button" className="bs-back ps-settings-back cui-set-back" onClick={closeCreatorSettingsDetail}>
                    <ChevronLeft size={18} /> <span>All settings</span>
                  </button>
              {activeTab === 'profile' && user?.id && (
                <CreatorProfileModal
                  id={user.id}
                  asPage
                  editable
                  photo={user?.profile_photo || user?.profile_picture}
                  onClose={() => navigate('/settings', { replace: true })}
                />
              )}
              {false && (
                <>
                  {user?.role === 'creator' && (
                    <div style={{
                      background: '#f9f9f9',
                      border: '1px solid #e0e0e0',
                      borderRadius: '8px',
                      padding: '20px',
                      marginBottom: '24px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between'
                    }}>
                      <div>
                        <p style={{ margin: '0 0 8px 0', fontSize: '14px', color: '#666' }}>Creator Level</p>
                        <h3 style={{ margin: '0 0 8px 0', fontSize: '18px', color: '#07074e' }}>
                          {getLevelInfo(completedWorks).level}
                        </h3>
                        <p style={{ margin: '0', fontSize: '13px', color: '#999' }}>
                          {completedWorks} completed {completedWorks === 1 ? 'work' : 'works'}
                        </p>
                      </div>
                      <span style={{
                        background: getLevelInfo(completedWorks).color,
                        color: 'white',
                        padding: '8px 16px',
                        borderRadius: '24px',
                        fontSize: '13px',
                        fontWeight: '600'
                      }}>
                        {getLevelInfo(completedWorks).badge}
                      </span>
                    </div>
                  )}
                  <h2>Profile Information</h2>

                  <div className="ps-form-group">
                    <label>Profile Photo</label>
                    <div className="ps-photo-upload">
                      <div className="ps-photo-preview">
                        {profilePhoto ? (
                          <img src={`${BACKEND_URL}${profilePhoto}`} alt="Profile" />
                        ) : (
                          <div className="ps-photo-placeholder">
                            <Camera size={48} />
                          </div>
                        )}
                      </div>
                      <div className="ps-photo-actions">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoUpload}
                          id="photo-upload"
                        />
                        <label htmlFor="photo-upload">
                          {uploadingPhoto ? 'Uploading...' : 'Change Photo'}
                        </label>
                        <p className="ps-hint">JPG, PNG or WebP. Max 2MB.</p>
                      </div>
                    </div>
                  </div>

                  <div className="ps-form-group">
                    <label>Banner Image</label>
                    <div className="ps-banner-upload">
                      <div
                        className="ps-banner-preview"
                        style={{ cursor: 'pointer' }}
                        onClick={() => bannerInputRef.current?.click()}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') bannerInputRef.current?.click(); }}
                      >
                        {profileBanner ? (
                          <img src={profileBanner.startsWith('http') ? profileBanner : `${BACKEND_URL}${profileBanner}`} alt="Banner" />
                        ) : (
                          <div className="ps-banner-placeholder"><Camera size={28} /> Add a banner</div>
                        )}
                      </div>
                      <div className="ps-photo-actions">
                        <input
                          ref={bannerInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleBannerUpload}
                          id="banner-upload"
                          style={{ display: 'none' }}
                        />
                        <button
                          type="button"
                          className="ps-upload-btn"
                          onClick={() => bannerInputRef.current?.click()}
                          disabled={uploadingBanner}
                        >
                          {uploadingBanner ? 'Uploading...' : (profileBanner ? 'Change Banner' : 'Upload Banner')}
                        </button>
                        <p className="ps-hint">Wide cover image. JPG, PNG or WebP. Max 5MB.</p>
                      </div>
                    </div>
                  </div>

                  <div className="ps-form-group">
                    <label>Bio</label>
                    <textarea
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Tell us about yourself..."
                      rows={4}
                      maxLength={500}
                    />
                    <span className="ps-char-count">{bio.length}/500</span>
                  </div>

                  <div className="ps-form-group">
                    <label>Description</label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Add a detailed description..."
                      rows={6}
                      maxLength={1000}
                    />
                    <span className="ps-char-count">{description.length}/1000</span>
                  </div>

                  <h3 className="ps-subsection-title">Creator Details</h3>

                  <div className="ps-form-group">
                    <label>Gender</label>
                    <select value={gender} onChange={(e) => setGender(e.target.value)}>
                      <option value="">Select gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Non-binary">Non-binary</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                    <span className="ps-hint">Optional - Creator's gender</span>
                  </div>

                  <div className="ps-form-group">
                    <label>Languages</label>
                    <div className="ps-multi-select">
                      {['English', 'Hindi', 'Spanish', 'French', 'German', 'Portuguese', 'Italian', 'Arabic', 'Mandarin', 'Japanese', 'Korean', 'Bengali', 'Tamil', 'Telugu', 'Marathi', 'Gujarati', 'Punjabi', 'Other'].map((lang) => (
                        <label key={lang} className={`ps-chip ${languages.includes(lang) ? 'is-selected' : ''}`}>
                          <input
                            type="checkbox"
                            checked={languages.includes(lang)}
                            onChange={() => toggleLanguage(lang)}
                          />
                          <span>{lang}</span>
                        </label>
                      ))}
                    </div>
                    <span className="ps-hint">Optional - Select all languages you speak ({languages.length} selected)</span>
                  </div>

                  <div className="ps-form-group">
                    <label>Country</label>
                    <select value={country} onChange={(e) => setCountry(e.target.value)}>
                      <option value="">Select country</option>
                      <option value="India">India</option>
                      <option value="United States">United States</option>
                      <option value="United Kingdom">United Kingdom</option>
                      <option value="Canada">Canada</option>
                      <option value="Australia">Australia</option>
                      <option value="Germany">Germany</option>
                      <option value="France">France</option>
                      <option value="Spain">Spain</option>
                      <option value="Italy">Italy</option>
                      <option value="Brazil">Brazil</option>
                      <option value="Mexico">Mexico</option>
                      <option value="Japan">Japan</option>
                      <option value="South Korea">South Korea</option>
                      <option value="China">China</option>
                      <option value="UAE">UAE</option>
                      <option value="Singapore">Singapore</option>
                      <option value="Other">Other</option>
                    </select>
                    <span className="ps-hint">Optional - Country of residence</span>
                  </div>

                  <div className="ps-form-group">
                    <label>Age Range</label>
                    <select value={ageRange} onChange={(e) => setAgeRange(e.target.value)}>
                      <option value="">Select age range</option>
                      <option value="13-17">13-17 years old</option>
                      <option value="18-24">18-24 years old</option>
                      <option value="25-34">25-34 years old</option>
                      <option value="35-44">35-44 years old</option>
                      <option value="45-54">45-54 years old</option>
                      <option value="55+">55+ years old</option>
                    </select>
                    <span className="ps-hint">Optional - Creator's age range</span>
                  </div>

                  <button
                    className="ps-btn-primary"
                    onClick={handleUpdateProfile}
                    disabled={loading}
                  >
                    <Save size={20} /> {loading ? 'Saving...' : 'Save Changes'}
                  </button>
                </>
              )}

              {activeTab === 'privacy' && ['all', 'security'].includes(creatorFocus) && (
                <>
                  <h2>Privacy &amp; Security</h2>
                  <p className="ps-panel-desc">Manage your password, account protection, and privacy preferences.</p>
                  <h3>Change Password</h3>
                  <form onSubmit={handleChangePassword} className="ps-password-compact">
                    <div className="ps-form-group">
                      <label>Current Password</label>
                      <input
                        type="password"
                        autoComplete="current-password"
                        value={oldPassword}
                        onChange={(e) => setOldPassword(e.target.value)}
                        placeholder="Enter current password"
                        required
                      />
                    </div>

                    <div className="ps-form-group">
                      <label>New Password</label>
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Enter new password (min 8 characters)"
                        required
                      />
                    </div>

                    <div className="ps-form-group">
                      <label>Confirm New Password</label>
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm new password"
                        required
                      />
                    </div>

                    <button type="submit" className="ps-btn-primary" disabled={loading}>
                      <Lock size={20} /> {loading ? 'Changing...' : 'Change Password'}
                    </button>
                  </form>
                </>
              )}

              {activeTab === 'privacy' && ['all', 'security'].includes(creatorFocus) && (
                <>
                  <h2 className="ps-2fa-compact-title" style={{ marginTop: 28, paddingTop: 24, borderTop: '1px solid #eef0f6' }}>Two-Factor Authentication</h2>
                  <p className="ps-panel-desc ps-2fa-compact-desc">
                    Add an extra layer of security to your account with 2FA using Google Authenticator.
                  </p>

                  {!twoFAEnabled ? (
                    <>
                      {!showQR ? (
                        <div className="ps-2fa-setup ps-2fa-setup--compact">
                          <div className="ps-info-box ps-info-box--compact">
                            <Shield size={48} />
                            <h3>Enable Two-Factor Authentication</h3>
                            <p>Protect your account with an additional security layer</p>
                          </div>
                          <button
                            className="ps-btn-primary"
                            onClick={handleSetup2FA}
                            disabled={loading}
                          >
                            <Shield size={20} /> {loading ? 'Setting up...' : 'Setup 2FA'}
                          </button>
                        </div>
                      ) : (
                        <div className="ps-2fa-verification">
                          <h3>Scan QR Code</h3>
                          <p>Open Google Authenticator and scan this QR code:</p>
                          <div className="ps-qr-code">
                            <img src={qrCode} alt="QR Code" />
                          </div>
                          <div className="ps-secret-key">
                            <p><strong>Manual Entry Key:</strong></p>
                            <code>{secret}</code>
                          </div>
                          <div className="ps-form-group">
                            <label>Enter 6-digit code from Google Authenticator</label>
                            <input
                              type="text"
                              value={verificationCode}
                              onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                              placeholder="000000"
                              maxLength={6}
                            />
                          </div>
                          <button
                            className="ps-btn-primary"
                            onClick={handleVerify2FA}
                            disabled={loading}
                          >
                            {loading ? 'Verifying...' : 'Verify & Enable'}
                          </button>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="ps-2fa-enabled">
                      <div className="ps-success-box">
                        <Shield size={48} />
                        <h3>2FA is Enabled</h3>
                        <p>Your account is protected with two-factor authentication</p>
                      </div>
                      <div className="ps-form-group">
                        <label>Enter your password to disable 2FA</label>
                        <input
                          type="password"
                          value={disablePassword}
                          onChange={(e) => setDisablePassword(e.target.value)}
                          placeholder="Enter your password"
                        />
                      </div>
                      <button
                        className="ps-btn-danger"
                        onClick={handleDisable2FA}
                        disabled={loading}
                      >
                        {loading ? 'Disabling...' : 'Disable 2FA'}
                      </button>
                    </div>
                  )}
                </>
              )}

              {activeTab === 'notifications' && (
                <>
                  <h2>Notifications</h2>
                  <p className="ps-panel-desc">Choose what you want to be notified about.</p>
                  <div className="ps-toggle-list">
                    {CREATOR_NOTIF_ROWS.map(([key, title, desc, Icon]) => (
                      <div className="ps-toggle-row" key={key}>
                        <span className="ps-toggle-ic"><Icon size={19} /></span>
                        <div className="ps-toggle-txt"><strong>{title}</strong><p>{desc}</p></div>
                        <button
                          type="button"
                          className={`ps-switch ${creatorNotif[key] ? 'is-on' : ''}`}
                          onClick={() => setCreatorNotif((c) => ({ ...c, [key]: !c[key] }))}
                          aria-label={`Toggle ${title}`}
                        ><i /></button>
                      </div>
                    ))}
                  </div>
                  <button className="ps-btn-primary" onClick={saveCreatorNotif}><Save size={20} /> Save Preferences</button>
                </>
              )}

              {activeTab === 'privacy' && (
                <>
                  {['all', 'standing'].includes(creatorFocus) && (<>
                  <h2 className="ps-privacy-prefs" style={{ marginTop: 28, paddingTop: 24, borderTop: '1px solid #eef0f6' }}>Privacy Preferences</h2>
                  <p className="ps-panel-desc">Control who can see and reach you.</p>

                  {renderAccountStanding()}

                  <div className="ps-toggle-list">
                    {CREATOR_PRIVACY_ROWS.map(([key, title, desc, Icon]) => (
                      <div className="ps-toggle-row" key={key}>
                        <span className="ps-toggle-ic"><Icon size={19} /></span>
                        <div className="ps-toggle-txt"><strong>{title}</strong><p>{desc}</p></div>
                        <button
                          type="button"
                          className={`ps-switch ${privacy[key] ? 'is-on' : ''}`}
                          onClick={() => setPrivacy((c) => ({ ...c, [key]: !c[key] }))}
                          aria-label={`Toggle ${title}`}
                        ><i /></button>
                      </div>
                    ))}
                  </div>
                  <button className="ps-btn-primary" onClick={savePrivacy}><Save size={20} /> Save Privacy Settings</button>
                  </>)}

                  {['all', 'legal'].includes(creatorFocus) && (
                  <div className="ps-legal">
                    <h3>Legal &amp; Policies</h3>
                    <div className="ps-legal-list">
                      {LEGAL_DOCS.map((d) => (
                        <button type="button" key={d.name} className="ps-legal-row" onClick={() => setLegalDoc(d)}>
                          <span className="ps-legal-ic"><d.icon size={19} /></span>
                          <div className="ps-legal-txt"><strong>{d.name}</strong><p>{d.desc}</p></div>
                          <ChevronRight size={18} className="ps-legal-arrow" />
                        </button>
                      ))}
                    </div>
                  </div>
                  )}

                  {['all', 'account'].includes(creatorFocus) && (
                  <div className="ps-danger-zone">
                    <h3>Deactivate or delete account</h3>
                    <div className="ps-danger-row">
                      <div><strong>Deactivate account</strong><p>Temporarily hide your profile. Reactivate anytime by logging in.</p></div>
                      <button type="button" className="ps-btn-outline-danger" onClick={handleDeactivate}>Deactivate</button>
                    </div>
                    <div className="ps-danger-row">
                      <div><strong>Delete account</strong><p>Permanently remove your account and all data. This can’t be undone.</p></div>
                      <button type="button" className="ps-btn-danger" onClick={handleDeleteAccount}><Trash2 size={16} /> Delete</button>
                    </div>
                  </div>
                  )}
                </>
              )}

              {activeTab === 'follow' && (
                <>
                  <h2>Follow us</h2>
                  <p className="ps-panel-desc">Stay updated with UGCad.io on social media.</p>
                  <div className="ps-social-grid">
                    {SOCIAL_LINKS.map((s) => {
                      const inner = (
                        <>
                          <span className="ps-social-ic" style={{ background: s.color }}>
                            {s.icon
                              ? <s.icon size={22} />
                              : <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" clipRule="evenodd" d={s.path} /></svg>}
                          </span>
                          <div><strong>{s.name}{s.comingSoon ? ' (Coming soon)' : ''}</strong><small>{s.handle}</small></div>
                        </>
                      );
                      return s.comingSoon
                        ? <div key={s.name} className="ps-social-card is-soon">{inner}</div>
                        : <a key={s.name} className="ps-social-card" href={s.url} target="_blank" rel="noreferrer">{inner}</a>;
                    })}
                  </div>
                </>
              )}
                </div>
              </>
            )}
          </div>
      </div>
      </div>

      <style>{`
        .ps-toggle-list{display:flex;flex-direction:column;gap:10px;margin-bottom:22px}
        .ps-toggle-row{display:flex;align-items:center;gap:14px;padding:14px 16px;border:1px solid #eef0f6;border-radius:14px;background:#fff}
        .ps-toggle-ic{width:40px;height:40px;flex:none;border-radius:11px;display:grid;place-items:center;background:#eef0ff;color:#5b6bff}
        .ps-toggle-txt{flex:1;min-width:0}
        .ps-toggle-txt strong{display:block;font-size:14.5px;color:#15163a}
        .ps-toggle-txt p{margin:2px 0 0;color:#9296ba;font-size:12.5px}
        .ps-switch{flex:none;width:46px;height:26px;border-radius:20px;border:none;background:#dfe2ef;cursor:pointer;position:relative;transition:background .18s}
        .ps-switch i{position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:left .18s;box-shadow:0 2px 5px rgba(0,0,0,.2)}
        .ps-switch.is-on{background:linear-gradient(100deg,#5b6bff,#4452f0)}
        .ps-switch.is-on i{left:23px}

        .ps-legal{margin-top:28px;padding-top:22px;border-top:1px solid #eef0f6}
        .ps-legal h3{font-size:15px;color:#15163a;margin:0 0 14px}
        .ps-legal-list{display:flex;flex-direction:column;gap:10px}
        .ps-legal-row{display:flex;align-items:center;gap:14px;padding:14px 16px;border:1px solid #eef0f6;border-radius:14px;text-decoration:none;background:#fff;transition:.16s}
        .ps-legal-row:hover{border-color:#cdd4ff;background:#f7f8ff}
        .ps-legal-ic{width:40px;height:40px;flex:none;border-radius:11px;display:grid;place-items:center;background:#eef0ff;color:#5b6bff}
        .ps-legal-txt{flex:1;min-width:0}
        .ps-legal-txt strong{display:block;font-size:14.5px;color:#15163a}
        .ps-legal-txt p{margin:2px 0 0;color:#9296ba;font-size:12.5px}
        .ps-legal-arrow{flex:none;color:#9296ba}
        .ps-danger-zone{margin-top:30px;padding-top:22px;border-top:1px solid #eef0f6}
        .ps-danger-zone h3{font-size:15px;color:#e11d48;margin:0 0 14px}
        .ps-danger-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px 16px;border:1px solid #fdd8e2;background:#fff5f8;border-radius:14px;margin-bottom:10px}
        .ps-danger-row strong{display:block;font-size:14px;color:#15163a}
        .ps-danger-row p{margin:3px 0 0;color:#9296ba;font-size:12.5px;max-width:420px}
        .ps-btn-outline-danger{flex:none;border:1px solid #f2b8c6;background:#fff;color:#e11d48;border-radius:11px;padding:9px 18px;font-weight:700;font-size:13.5px;cursor:pointer;font-family:inherit}
        .ps-btn-outline-danger:hover{background:#fff0f4}
        .ps-danger-row .ps-btn-danger{display:inline-flex;align-items:center;gap:7px;flex:none;width:auto;margin:0;padding:9px 18px}
        /* Phone: stack the label above a full-width button. The row never wrapped, so
           the non-shrinking Delete/Deactivate button crushed the explanatory copy into
           a ~150px column. */
        @media (max-width:620px){
          .ps-danger-row{flex-wrap:wrap;align-items:flex-start}
          .ps-danger-row p{max-width:none}
          .ps-danger-row .ps-btn-outline-danger,
          .ps-danger-row .ps-btn-danger{width:100%;justify-content:center}
        }

        .ps-social-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
        .ps-social-card{display:flex;align-items:center;gap:13px;padding:16px;border:1px solid #eef0f6;border-radius:14px;text-decoration:none;transition:.16s;background:#fff}
        .ps-social-card:hover{border-color:#cdd4ff;background:#f7f8ff;transform:translateY(-2px)}
        .ps-social-ic{width:44px;height:44px;flex:none;border-radius:12px;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,#5b6bff,#6d7bff)}
        .ps-social-ic svg{display:block}
        .ps-social-card.is-soon{cursor:default}
        .ps-social-card.is-soon:hover{transform:none;border-color:#eef0f6;background:#fff}
        .ps-social-card.is-soon strong{color:#585c7e}
        .ps-social-card strong{display:block;font-size:14.5px;color:#15163a}
        .ps-social-card small{color:#9296ba;font-size:12.5px}
        @media (max-width:640px){
          .ps-page-head{display:none}
          .cmk-page:has(> .ps-content){max-width:none;padding:0 0 88px}
          .cmk-page:has(> .ps-content).cmk-wrap{padding-left:0;padding-right:0}
          .ps-social-grid{grid-template-columns:1fr}
          .cmk-page-head h1{font-size:24px;line-height:1.2}
          .cmk-page-head p{font-size:13.5px;line-height:1.45}
          .ps-content{padding:0;overflow:visible}
          .ps-container{gap:0;max-width:none}
          .ps-settings-back{margin:0 0 14px}
          .ps-panel{min-height:calc(100dvh - var(--cmk-nav-height,72px) - 58px);padding:16px 14px;border-radius:0;box-shadow:none}
          .ps-settings-menu{border-radius:0;border-left:0;border-right:0;box-shadow:none}
          .ps-panel h2{font-size:22px;line-height:1.2;margin:0 0 6px}
          .ps-panel-desc{font-size:13px;line-height:1.45;margin-bottom:20px}
          .ps-form-group{margin-bottom:17px}
          .ps-form-group label{font-size:13px;margin-bottom:6px}
          .ps-form-group input[type="text"],
          .ps-form-group input[type="password"],
          .ps-form-group input[type="file"],
          .ps-form-group textarea,
          .ps-form-group select{padding:10px 12px;border-width:1.5px;border-radius:10px;font-size:16px;letter-spacing:normal}
          .ps-form-group input::placeholder,
          .ps-form-group textarea::placeholder{font-size:13px;letter-spacing:normal}
          .ps-btn-primary,.ps-btn-danger{padding:10px 18px;border-radius:10px;font-size:13.5px}
          .ps-btn-primary svg,.ps-btn-danger svg{width:17px;height:17px}
          .ps-info-box,.ps-success-box{padding:20px 14px;margin-bottom:17px}
          .ps-info-box svg,.ps-success-box svg{width:38px;height:38px;margin-bottom:10px}
          .ps-info-box h3,.ps-success-box h3{font-size:18px;line-height:1.3;margin:0 0 5px}
          .ps-info-box p,.ps-success-box p{font-size:12.5px;line-height:1.45;margin:0}
          .ps-toggle-list{gap:8px;margin-bottom:17px}
          .ps-toggle-row{gap:10px;padding:11px 12px;border-radius:12px}
          .ps-toggle-ic{width:34px;height:34px;border-radius:9px}
          .ps-toggle-ic svg{width:16px;height:16px}
          .ps-toggle-txt strong{font-size:13px;line-height:1.3}
          .ps-toggle-txt p{font-size:11px;line-height:1.35}
          .ps-switch{width:40px;height:23px}
          .ps-switch i{width:17px;height:17px}
          .ps-switch.is-on i{left:20px}
          .ps-social-grid{gap:8px}
          .ps-social-card{gap:10px;padding:11px 12px;border-radius:12px}
          .ps-social-ic{width:38px;height:38px;border-radius:10px}
          .ps-social-ic svg{width:18px;height:18px}
          .ps-social-card strong{font-size:13px;line-height:1.3}
          .ps-social-card small{font-size:11px}
        }
      `}</style>
      {legalDoc && (
        <div className="ps-legal-overlay" onClick={() => setLegalDoc(null)}>
          <div className="ps-legal-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ps-legal-modal-head">
              <span className="ps-legal-modal-ic"><legalDoc.icon size={20} /></span>
              <div className="ps-legal-modal-title"><h3>{legalDoc.name}</h3><small>Last updated: {legalDoc.updated}</small></div>
              <button type="button" className="ps-legal-modal-x" onClick={() => setLegalDoc(null)} aria-label="Close">✕</button>
            </div>
            <div className="ps-legal-modal-body">
              <LegalSections doc={legalDoc} wrapProps={{ className: 'ps-legal-modal-sec' }} />
              {!legalDoc.full && <p className="ps-legal-modal-foot">This summary is provided for your convenience and may be updated from time to time.</p>}
            </div>
          </div>
          <style>{`
            .ps-legal-overlay{position:fixed;inset:0;z-index:1400;background:rgba(15,22,58,.5);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:max(20px,env(safe-area-inset-top)) max(20px,env(safe-area-inset-right)) max(20px,env(safe-area-inset-bottom)) max(20px,env(safe-area-inset-left))}
            .ps-legal-modal{width:min(560px,100%);max-height:86vh;max-height:calc(100dvh - 40px);display:flex;flex-direction:column;background:#fff;border-radius:20px;box-shadow:0 30px 70px -20px rgba(15,22,58,.5);animation:psLegalIn .2s ease}
            @keyframes psLegalIn{from{transform:translateY(8px);opacity:.6}to{transform:none;opacity:1}}
            .ps-legal-modal-head{display:flex;align-items:center;gap:13px;padding:18px 20px;border-bottom:1px solid #eef0f6}
            .ps-legal-modal-ic{width:44px;height:44px;flex:none;border-radius:13px;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,#5b6bff,#6d7bff)}
            .ps-legal-modal-title{flex:1;min-width:0}
            .ps-legal-modal-title h3{margin:0;font-family:var(--font-head,'Plus Jakarta Sans',sans-serif);font-size:18px;color:#15163a}
            .ps-legal-modal-title small{color:#9296ba;font-size:12.5px}
            .ps-legal-modal-x{flex:none;width:44px;height:44px;border:none;background:#f1f3fa;color:#15163a;border-radius:10px;cursor:pointer;font-size:15px}
            .ps-legal-modal-x:hover{background:#e7eaf5}
            .ps-legal-modal-body{padding:20px;overflow-y:auto}
            .ps-legal-modal-sec{margin-bottom:16px}
            .ps-legal-modal-sec h4{margin:0 0 5px;font-size:14.5px;font-weight:800;color:#15163a}
            .ps-legal-modal-sec p{margin:0;color:#585c7e;font-size:14px;line-height:1.65}
            .ps-legal-modal-foot{margin:8px 0 0;color:#9296ba;font-size:12.5px;font-style:italic}
          `}</style>
        </div>
      )}
      {renderAccountActionCard()}
    </CreatorTopNavLayout>
  );
}
