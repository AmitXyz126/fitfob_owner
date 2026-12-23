import { getApiBaseUrl } from '@/store/useEnvStore';

const getBaseUrl = () => getApiBaseUrl();

export const ENDPOINTS = {
  get REGISTER() { return `${getBaseUrl()}/api/register-with-role`; },
  get RESENDOTP() { return `${getBaseUrl()}/api/resend-register-otp`; },
  get VERIFY_OTP() { return `${getBaseUrl()}/api/verify-register-otp`; },
  get LOGIN() { return `${getBaseUrl()}/api/login`; },
  get FORGOT_SEND_OTP() { return `${getBaseUrl()}/api/auth/forgot-password`; },
  get FORGOT_RESEND_OTP() { return `${getBaseUrl()}/api/auth/resend-reset-otp`; },
  get FORGOT_VERIFY_OTP() { return `${getBaseUrl()}/api/auth/verify-otp`; },
  get FORGOT_SET_PASSWORD() { return `${getBaseUrl()}/api/auth/reset-password`; },
  get UPLOADFILE() { return `${getBaseUrl()}/api/upload`; },
  get UPLOAD() { return `${getBaseUrl()}/api/upload`; },
  get UPLOAD_FILE() { return `${getBaseUrl()}/api/upload`; },
  get GOOGLE_AUTH() { return `${getBaseUrl()}/api/clubOwner/google`; },
  get FACEBOOK_AUTH() { return `${getBaseUrl()}/api/clubOwner/facebook`; },

  // Onboarding Flow
  get GET_ONBOARDING_STATUS() { return `${getBaseUrl()}/api/pending-club-owner/me`; },
  get STEP_1() { return `${getBaseUrl()}/api/pending-club-owner/club-owner-details`; },
  get STEP_2() { return `${getBaseUrl()}/api/pending-club-owner/map-location`; },
  get STEP_3() { return `${getBaseUrl()}/api/pending-club-owner/address-details`; },
  get STEP_4() { return `${getBaseUrl()}/api/pending-club-owner/configure-club`; },
  get Step_5() { return `${getBaseUrl()}/api/pending-club-owner/upload-government-doc`; },
  get VERIFY_GOVERNMENT_DOC() { return `${getBaseUrl()}/api/pending-club-owner/verify-government-doc`; },
  get Step_6() { return `${getBaseUrl()}/api/pending-club-owner/confirm-government-docs`; },
  get Get() { return `${getBaseUrl()}/api/pending-club-owner/documents`; },
  get PENDING_SEND_OTP() { return `${getBaseUrl()}/api/pending-club-owner/send-otp`; },
  get PENDING_VERIFY_OTP() { return `${getBaseUrl()}/api/pending-club-owner/verify-otp`; },
  get PENDING_RESEND_OTP() { return `${getBaseUrl()}/api/pending-club-owner/resend-otp`; },

  // Pending-club-owner photo endpoints (Onboarding flow)
  get UPLOAD_CLUB_PHOTO() { return `${getBaseUrl()}/api/pending-club-owner/upload-club-photo`; },
  get GET_CLUB_PHOTOS() { return `${getBaseUrl()}/api/pending-club-owner/club-photos`; },
  DELETE_CLUB_PHOTO: (documentId: string) => `${getBaseUrl()}/api/pending-club-owner/club-photos/${documentId}`,

  // Club Photos endpoints (Approved club owner - ClubPhotosScreen)
  get CLUB_PHOTOS_GET_ME() { return `${getBaseUrl()}/api/club-photos/me`; },
  get CLUB_PHOTOS_UPLOAD() { return `${getBaseUrl()}/api/club-photos`; },
  CLUB_PHOTOS_DELETE: (documentId: string) => `${getBaseUrl()}/api/club-photos/${documentId}`,
  get CONFIRM_ONBOARDING() { return `${getBaseUrl()}/api/pending-club-owner/confirm`; },
  get GET_CLUB_SERVICES() { return `${getBaseUrl()}/api/club-services`; },
  get GET_CLUB_FACILITIES() { return `${getBaseUrl()}/api/club-facilities`; },

  get CHANGE_PASSWORD() { return `${getBaseUrl()}/api/change-password`; },
  get CLUB_OWNERS() { return `${getBaseUrl()}/api/club-owners`; },
  get MY_CLUB_OWNER() { return `${getBaseUrl()}/api/club-owner/me`; },
  get MY_DOCUMENTS() { return `${getBaseUrl()}/api/my-documents`; },
  get VERIFICATION_STATUS() { return `${getBaseUrl()}/api/verify-approval/verification-status`; },

  // Club Owner Today's Check-ins
  get CLIENT_CHECKIN_SCAN() { return `${getBaseUrl()}/api/client-checkin/scan`; },
  get TODAY_CHECKINS() { return `${getBaseUrl()}/api/club-owners/today-checkins`; },

  // Holidays & Closures
  get HOLIDAYS() { return `${getBaseUrl()}/api/holidays`; },
  HOLIDAY_BY_ID: (id: string | number) => `${getBaseUrl()}/api/holidays/${id}`,

  // Club Owner OTP endpoints (Edit Phone Number / Profile)
  get CLUB_OWNER_SEND_OTP() { return `${getBaseUrl()}/api/club-owner/send-otp`; },
  get CLUB_OWNER_VERIFY_OTP() { return `${getBaseUrl()}/api/club-owner/verify-otp`; },
  get CLUB_OWNER_RESEND_OTP() { return `${getBaseUrl()}/api/club-owner/resend-otp`; },

  // Local Membership Plans
  get LOCAL_MEMBERSHIP_PLANS() { return `${getBaseUrl()}/api/local-membership-plans`; },
  get LOCAL_MEMBERSHIP_MY_PLANS() { return `${getBaseUrl()}/api/local-membership-plans/my-plans`; },
  LOCAL_MEMBERSHIP_PLAN_BY_ID: (documentId: string) => `${getBaseUrl()}/api/local-membership-plans/${documentId}`,
  LOCAL_MEMBERSHIP_STATUS: (documentId: string) => `${getBaseUrl()}/api/local-membership/${documentId}`,
  get LOCAL_MEMBERSHIP_BASE() { return `${getBaseUrl()}/api/local-membership`; },

  // Gym Contracts
  get GYM_CONTRACTS_MY_CONTRACT() { return `${getBaseUrl()}/api/gym-contracts/my-contract`; },

  // Members
  get MEMBER_LIST() { return `${getBaseUrl()}/api/member-list`; },
  MEMBER_DETAILS: (docId: string) => `${getBaseUrl()}/api/member-list/${docId}`,

  // Offline Members & Approvals
  get OFFLINE_MEMBERS() { return `${getBaseUrl()}/api/club-owner/offline-members`; },
  get PENDING_APPROVALS() { return `${getBaseUrl()}/api/club-owner/pending-approvals`; },
  PENDING_APPROVAL_APPROVE: (id: string | number) => `${getBaseUrl()}/api/club-owner/pending-approvals/${id}/approve`,
  PENDING_APPROVAL_REJECT: (id: string | number) => `${getBaseUrl()}/api/club-owner/pending-approvals/${id}/reject`,

  // Trial Settings & Guests
  get TRIAL_SETTINGS() { return `${getBaseUrl()}/api/club-owner/trial-settings`; },
  get TRIAL_GUESTS() { return `${getBaseUrl()}/api/club-owner/trial-guests`; },

  // Payouts & Earnings Summary
  get PAYOUTS_SUMMARY() { return `${getBaseUrl()}/api/club-owner/payouts/summary`; },
  get PAYOUTS_TRANSACTIONS() { return `${getBaseUrl()}/api/club-owner/payouts/transactions`; },

  // Notifications
  get REGISTER_DEVICE_TOKEN() { return `${getBaseUrl()}/api/device-tokens/register`; },
  get UNREGISTER_DEVICE_TOKEN() { return `${getBaseUrl()}/api/device-tokens/unregister`; },
};
