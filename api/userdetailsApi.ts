/* eslint-disable @typescript-eslint/no-unused-vars */
import api from './apiInstance';
import { ENDPOINTS } from './endpoint';
import { useAuthStore } from '@/store/useAuthStore';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface PhotoFile {
  uri: string;
  name: string;
  type: string;
}

export const userDetailsApi = {
  simpleUpload: async (file: File) => {
    const formData = new FormData();
    formData.append('files', file);
    const response = await api.post(ENDPOINTS.UPLOADFILE, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    // Return only the ID from response
    return response.data;
  },

  uploadFile: async (fileData: { uri: string; name?: string; type?: string }) => {
    const formData = new FormData();
    const fileToUpload = {
      uri: fileData.uri,
      name: fileData.name || `file_${Date.now()}.jpg`,
      type: fileData.type || 'image/jpeg',
    };
    formData.append('files', fileToUpload as any);

    const response = await api.post(ENDPOINTS.UPLOADFILE, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        Accept: 'application/json',
      },
      transformRequest: (data) => data,
    });

    return response.data;
  },

  getMe: async () => {
    try {
      const currentUser = useAuthStore.getState().user;
      const currentUserEmail = currentUser?.email
        ? String(currentUser.email).toLowerCase().trim()
        : '';

      const response = await api.get(ENDPOINTS.GET_ONBOARDING_STATUS);
      const data = response.data;
      console.log('Data: ', data);

      if (data) {
        const details = data.details || (data.data ? data.data : {});
        const recordEmail =
          details.email || data.email || data.user?.email
            ? String(details.email || data.email || data.user?.email)
                .toLowerCase()
                .trim()
            : '';

        // Safety check: If API returns a record for a different user email, ignore it and treat as fresh draft
        if (recordEmail && currentUserEmail && recordEmail !== currentUserEmail) {
          console.warn(
            `⚠️ [getMe] Email mismatch: backend record is for (${recordEmail}), but logged in user is (${currentUserEmail}). Defaulting to fresh draft.`
          );
          return {
            status: 'draft',
            currentStep: 1,
            isApprovedOwner: false,
            verification_status: 'draft',
            email: currentUserEmail,
          };
        }

        const mergedData = {
          ...details,
          ...data,
        };

        const currentStep = data.currentStep ?? details.currentStep ?? 1;
        const realStatus =
          details.status || (data.status === 'pending' ? 'draft' : data.status) || 'draft';

        const isApproved =
          mergedData.isApprovedOwner === true ||
          mergedData.verification_status === 'approved' ||
          mergedData.verificationStatus === 'approved' ||
          realStatus === 'approved';

        return {
          ...mergedData,
          id: details.id || data.id || data.pendingClubOwnerId,
          pendingClubOwnerId: details.id || data.id || data.pendingClubOwnerId,
          currentStep,
          status: realStatus,
          isApprovedOwner: isApproved,
          verification_status: isApproved
            ? 'approved'
            : mergedData.verification_status ||
              mergedData.verificationStatus ||
              (realStatus === 'in_review' || realStatus === 'completed' ? 'in_review' : 'draft'),
        };
      }
      return data;
      
    } catch (e: any) {
      const currentUserId = useAuthStore.getState().user?.id;
      const currentUserEmail = useAuthStore.getState().user?.email;

      try {
        const ownerRes = await api.get(ENDPOINTS.CLUB_OWNERS);
        const ownerList = ownerRes.data?.data || ownerRes.data || [];

        if (Array.isArray(ownerList) && ownerList.length > 0) {
          const matchingOwner = ownerList.find((o: any) => {
            const ownerUserId =
              o?.user?.id || o?.userId || o?.attributes?.user?.data?.id || o?.user_id;
            const ownerEmail = o?.email || o?.user?.email || o?.attributes?.email;
            if (currentUserId && ownerUserId && String(ownerUserId) === String(currentUserId))
              return true;
            if (
              currentUserEmail &&
              ownerEmail &&
              String(ownerEmail).toLowerCase() === String(currentUserEmail).toLowerCase()
            )
              return true;
            return false;
          });

          if (matchingOwner) {
            // console.log('✅ Approved Club Owner record found for current user:', matchingOwner);
            return {
              ...matchingOwner,
              status: 'approved',
              verification_status: 'approved',
              isApprovedOwner: true,
            };
          }
        }
      } catch (e) {
        console.log('Error fetching club-owners in getMe fallback:', e);
      }

      return {
        status: 'draft',
        currentStep: 1,
        isApprovedOwner: false,
        verification_status: 'draft',
      };
    }
  },

  saveStep1: async (id: number, data: any) => {
    const formData = new FormData();

    formData.append('clubName', data.clubName);
    formData.append('ownerName', data.ownerName);
    formData.append('phoneNumber', data.phone);
    if (data.gstNumber) {
      formData.append('gstNumber', data.gstNumber);
    }
    formData.append('email', data.email);

    if (data.logo?.uri) {
      const file = {
        uri: data.logo.uri,
        name: data.logo.name || `logo_${Date.now()}.jpg`,
        type: data.logo.type || 'image/jpeg',
      };

      formData.append('logo', file as any);
    } else if (typeof data.logo === 'string' && data.logo) {
      formData.append('logo', data.logo);
    }

    const response = await api.post(ENDPOINTS.STEP_1, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        Accept: 'application/json',
      },
      transformRequest: (data) => data,
    });

    return response.data;
  },

  verifyPendingOtp: async (
    payload:
      | {
          otp: string;
          [key: string]: any;
        }
      | string
  ) => {
    const otpValue =
      typeof payload === 'string' ? payload.trim() : String(payload?.otp || '').trim();
    // Payload strictly { "otp": "946542" } as expected by /api/pending-club-owner/verify-otp
    const body = { otp: otpValue };
    console.log('📡 [verifyPendingOtp] Payload:', body);
    const response = await api.post(ENDPOINTS.PENDING_VERIFY_OTP, body);
    console.log('✅ [verifyPendingOtp] Response:', response.data);
    return response.data;
  },

  resendPendingOtp: async (data?: any) => {
    console.log('📡 [resendPendingOtp] Payload:', data);
    const response = await api.post(ENDPOINTS.PENDING_RESEND_OTP, data || {});
    console.log('✅ [resendPendingOtp] Response:', response.data);
    return response.data;
  },

  saveStep2: async (id: number, data: { latitude: string; longitude: string }) => {
    const payload = {
      latitude: String(data.latitude),
      longitude: String(data.longitude),
    };
    const response = await api.post(ENDPOINTS.STEP_2, payload);
    return response.data;
  },
  saveStep3: async (
    id: number,
    data: { clubAddress: string; city: string; state: string; pincode: string }
  ) => {
    const payload = {
      clubAddress: data.clubAddress,
      city: data.city,
      state: data.state,
      pincode: data.pincode,
    };
    const response = await api.post(ENDPOINTS.STEP_3, payload);
    return response.data;
  },

  configureClub: async (id: number, data: any) => {
    const payload = {
      clubCategory: data.clubCategory,
      services: data.services,
      facilities: data.facilities,
      weekdayScheduling: data.weekdayScheduling,
    };
    const response = await api.post(ENDPOINTS.STEP_4, payload);
    return response.data;
  },
  // STEP 5: Document Upload (Multipart)

  uploadGovtDoc: async (docName: string, fileData: any) => {
    const formData = new FormData();

    formData.append('documentName', docName);

    const fileToUpload = {
      uri: fileData.uri,
      name: fileData.name || 'document.jpg',
      type: fileData.type || fileData.mimeType || 'image/jpeg',
    };

    formData.append('file', fileToUpload as any);

    console.log('Sending Payload:', docName, fileToUpload.uri);

    const response = await api.post(ENDPOINTS.Step_5, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        Accept: 'application/json',
      },
      transformRequest: (data) => data,
    });

    return response.data;
  },

  verifyGovernmentDoc: async (fileData: any) => {
    const formData = new FormData();

    const fileToUpload = {
      uri: fileData.uri,
      name: fileData.name || 'document.jpg',
      type: fileData.type || fileData.mimeType || 'image/jpeg',
    };

    formData.append('file', fileToUpload as any);

    console.log('Verifying Govt Doc Payload:', fileToUpload.uri);

    const response = await api.post(ENDPOINTS.VERIFY_GOVERNMENT_DOC, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        Accept: 'application/json',
      },
      transformRequest: (data) => data,
    });

    return response.data;
  },
  // STEP 6: Confirm All Docs
  confirmGovtDocs: async () => {
    const response = await api.post(ENDPOINTS.Step_6, {});
    return response.data;
  },

  getDocuments: async (isApprovedOwner: boolean = false) => {
    let result = null;

    if (isApprovedOwner) {
      try {
        const response = await api.get(ENDPOINTS.MY_DOCUMENTS);
        if (response.data) {
          const list =
            response.data?.documents ||
            response.data?.data ||
            (Array.isArray(response.data) ? response.data : []);
          if (Array.isArray(list) && list.length > 0) {
            return response.data;
          }
          result = response.data;
        }
      } catch (e: any) {
        console.warn(
          'MY_DOCUMENTS endpoint error, checking pending documents fallback:',
          e?.response?.status || e?.message
        );
      }
    }

    // Try pending-club-owner documents endpoint
    try {
      const response = await api.get(ENDPOINTS.Get);
      if (response.data) {
        const list =
          response.data?.documents ||
          response.data?.data ||
          (Array.isArray(response.data) ? response.data : []);
        if (Array.isArray(list) && list.length > 0) {
          return response.data;
        }
        if (!result) result = response.data;
      }
    } catch (e: any) {
      console.warn(
        'ENDPOINTS.Get (/api/pending-club-owner/documents) error:',
        e?.response?.status || e?.message
      );
    }

    // Fallback: check if GET_ONBOARDING_STATUS has documents embedded
    try {
      const meRes = await api.get(ENDPOINTS.GET_ONBOARDING_STATUS);
      const meData = meRes.data?.details || meRes.data?.data || meRes.data || {};
      const embeddedDocs =
        meData?.documents || meData?.governmentDocuments || meData?.govtDocs || meData?.docs || [];
      if (Array.isArray(embeddedDocs) && embeddedDocs.length > 0) {
        return { documents: embeddedDocs };
      }
    } catch (e) {}

    return result || [];
  },

  uploadSingleClubPhoto: async (data: {
    file: { uri: string; name?: string; type?: string };
    imageInfo: string;
  }) => {
    const formData = new FormData();
    formData.append('image', {
      uri: data.file.uri,
      name: data.file.name || `club_photo_${Date.now()}.jpg`,
      type: data.file.type || 'image/jpeg',
    } as any);
    formData.append('imageInfo', data.imageInfo || '');

    const response = await api.post(ENDPOINTS.UPLOAD_CLUB_PHOTO, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        Accept: 'application/json',
      },
      transformRequest: (d) => d,
    });
    return response.data;
  },

  getClubPhotos: async () => {
    let result: any = null;

    // 1. Try primary endpoint: GET /api/pending-club-owner/club-photos
    try {
      const response = await api.get(ENDPOINTS.GET_CLUB_PHOTOS);
      if (response?.data) {
        const d = response.data;
        const list =
          d?.photos ||
          d?.clubPhotos ||
          d?.data?.photos ||
          d?.data?.clubPhotos ||
          d?.details?.photos ||
          d?.details?.clubPhotos ||
          (Array.isArray(d?.data) ? d.data : null) ||
          (Array.isArray(d) ? d : []);

        if (Array.isArray(list) && list.length > 0) {
          return { ...response.data, photos: list };
        }
        result = response.data;
      }
    } catch (e: any) {
      console.log(
        'GET_CLUB_PHOTOS endpoint error, trying fallbacks:',
        e?.response?.status || e?.message
      );
    }

    // 2. Fallback: try MY_CLUB_OWNER (/api/club-owner/me) for approved / verified owners
    try {
      const meRes = await api.get(ENDPOINTS.MY_CLUB_OWNER);
      const meData = meRes.data?.data || meRes.data || {};
      const ownerPhotos =
        meData?.clubPhotos ||
        meData?.photos ||
        meData?.clubPhotoDetails ||
        meData?.photosWithDescription ||
        meData?.images ||
        meData?.clubOwnerDetail?.clubPhotos ||
        meData?.clubOwnerDetail?.photos ||
        [];

      if (Array.isArray(ownerPhotos) && ownerPhotos.length > 0) {
        return { photos: ownerPhotos, data: ownerPhotos };
      }
    } catch (e) {
      // ignore
    }

    // 3. Fallback: try GET_ONBOARDING_STATUS (/api/pending-club-owner/me)
    try {
      const statusRes = await api.get(ENDPOINTS.GET_ONBOARDING_STATUS);
      const statusData = statusRes.data?.details || statusRes.data?.data || statusRes.data || {};
      const pendingPhotos =
        statusData?.clubPhotos ||
        statusData?.photos ||
        statusData?.clubPhotoDetails ||
        statusData?.photosWithDescription ||
        statusData?.images ||
        [];

      if (Array.isArray(pendingPhotos) && pendingPhotos.length > 0) {
        return { photos: pendingPhotos, data: pendingPhotos };
      }
    } catch (e) {
      // ignore
    }

    // 4. Fallback: try CLUB_OWNERS list if current user has an owner profile
    try {
      const currentUserId = useAuthStore.getState().user?.id;
      const currentUserEmail = useAuthStore.getState().user?.email;
      const ownerListRes = await api.get(ENDPOINTS.CLUB_OWNERS);
      const owners = ownerListRes.data?.data || ownerListRes.data || [];
      if (Array.isArray(owners) && owners.length > 0) {
        const match = owners.find((o: any) => {
          const uId = o?.user?.id || o?.userId || o?.user_id;
          const uEmail = o?.email || o?.user?.email;
          if (currentUserId && uId && String(uId) === String(currentUserId)) return true;
          if (
            currentUserEmail &&
            uEmail &&
            String(uEmail).toLowerCase() === String(currentUserEmail).toLowerCase()
          )
            return true;
          return false;
        });

        if (match) {
          const matchPhotos = match?.clubPhotos || match?.photos || match?.clubPhotoDetails || [];
          if (Array.isArray(matchPhotos) && matchPhotos.length > 0) {
            return { photos: matchPhotos, data: matchPhotos };
          }
        }
      }
    } catch (e) {
      // ignore
    }

    return result || { photos: [] };
  },

  deleteClubPhoto: async (documentId: string) => {
    try {
      const response = await api.delete(ENDPOINTS.DELETE_CLUB_PHOTO(documentId));
      return response.data;
    } catch (error: any) {
      console.warn('deleteClubPhoto primary error:', error?.response?.status || error?.message);
      // Fallback: if documentId is numeric ID, some backends accept without prefix
      throw error;
    }
  },

  // --- Club Photos (Approved Club Owner - /api/club-photos) ---

  /** GET /api/club-photos/me → { data: [ { id, documentId, imageInfo, fileUrl, createdAt } ] } */
  getMyClubPhotos: async () => {
    const response = await api.get(ENDPOINTS.CLUB_PHOTOS_GET_ME);
    return response.data;
  },

  /** POST /api/club-photos (multipart) → { message, data: { id, documentId, imageInfo, fileUrl } } */
  uploadClubPhoto: async (data: {
    file: { uri: string; name?: string; type?: string };
    imageInfo: string;
  }) => {
    const formData = new FormData();
    formData.append('image', {
      uri: data.file.uri,
      name: data.file.name || `club_photo_${Date.now()}.jpg`,
      type: data.file.type || 'image/jpeg',
    } as any);
    formData.append('imageInfo', data.imageInfo || '');

    const response = await api.post(ENDPOINTS.CLUB_PHOTOS_UPLOAD, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
        Accept: 'application/json',
      },
      transformRequest: (d) => d,
    });
    return response.data;
  },

  /** DELETE /api/club-photos/:documentId → { message, deleted: { id, documentId, imageInfo, club_owner } } */
  deleteMyClubPhoto: async (documentId: string) => {
    const response = await api.delete(ENDPOINTS.CLUB_PHOTOS_DELETE(documentId));
    return response.data;
  },

  confirmOnboarding: async () => {
    const response = await api.post(ENDPOINTS.CONFIRM_ONBOARDING, {});
    return response.data;
  },

  updateClubOwner: async (id: number | string, payloadData: any) => {
    // Strip id from the body payload because id is passed in the URL
    const { id: _ignoredId, ...bodyData } = payloadData || {};

    // 1. Try PUT /api/club-owners/:id (for approved owners)
    if (id && id !== 0 && id !== '0') {
      try {
        const response = await api.put(`${ENDPOINTS.CLUB_OWNERS}/${id}`, {
          data: bodyData,
        });
        return response.data;
      } catch (error: any) {
        console.warn(
          `PUT ${ENDPOINTS.CLUB_OWNERS}/${id} failed (${error?.response?.status}), trying fallbacks...`
        );
      }
    }

    // 2. Try PUT /api/club-owner/me
    try {
      const response = await api.put(ENDPOINTS.MY_CLUB_OWNER, {
        data: bodyData,
      });
      return response.data;
    } catch (e: any) {
      console.warn('PUT MY_CLUB_OWNER fallback notice:', e?.response?.status || e?.message);
    }

    // 3. Fallback for pending owners - Step 1 details (clubName/ownerName)
    if (payloadData.clubName || payloadData.ownerName) {
      try {
        const formData = new FormData();
        if (payloadData.clubName) formData.append('clubName', payloadData.clubName);
        if (payloadData.ownerName) formData.append('ownerName', payloadData.ownerName);
        if (payloadData.phoneNumber || payloadData.phone) {
          formData.append('phoneNumber', payloadData.phoneNumber || payloadData.phone);
        }
        if (payloadData.gstNumber) formData.append('gstNumber', payloadData.gstNumber);
        if (payloadData.email) formData.append('email', payloadData.email);
        if (payloadData.logo) formData.append('logo', payloadData.logo);

        const response = await api.post(ENDPOINTS.STEP_1, formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
            Accept: 'application/json',
          },
          transformRequest: (data) => data,
        });
        return response.data;
      } catch (e: any) {
        console.warn('STEP_1 fallback notice:', e?.response?.status || e?.message);
      }
    }

    // 4. Fallback for pending owners - Step 4 config (services, facilities, timings)
    try {
      const response = await api.post(ENDPOINTS.STEP_4, payloadData);
      return response.data;
    } catch (e: any) {
      console.warn('STEP_4 fallback notice:', e?.response?.status || e?.message);
    }

    // 5. Fallback for pending owners - Step 3 address
    if (payloadData.clubAddress || payloadData.latitude) {
      try {
        const response = await api.post(ENDPOINTS.STEP_3, {
          clubAddress: payloadData.clubAddress,
          city: payloadData.city,
          state: payloadData.state,
          pincode: payloadData.pincode,
        });
        return response.data;
      } catch (e: any) {
        console.warn('STEP_3 fallback notice:', e?.response?.status || e?.message);
      }
    }

    // Final attempt: PUT /api/club-owners
    const response = await api.put(ENDPOINTS.CLUB_OWNERS, {
      data: bodyData,
    });
    return response.data;
  },

  getVerificationStatus: async () => {
    const response = await api.get(ENDPOINTS.VERIFICATION_STATUS);
    return response.data;
  },

  getMyClubOwner: async () => {
    try {
      const response = await api.get(ENDPOINTS.MY_CLUB_OWNER);
      const ownerData = response.data?.data || response.data || null;

      if (ownerData) {
        try {
          await AsyncStorage.setItem('club_owner_me', JSON.stringify(ownerData));
        } catch (e) {
          console.log('Error caching club_owner_me in AsyncStorage:', e);
        }

        // Sync ownerData directly to useAuthStore so user.clubOwnerDetail is instantly available without logout/login!
        try {
          const currentUser = useAuthStore.getState().user;
          if (currentUser) {
            useAuthStore
              .getState()
              .setUser(
                {
                  ...currentUser,
                  clubOwnerDetail: {
                    ...(currentUser.clubOwnerDetail || {}),
                    ...ownerData,
                  },
                },
                true
              )
              .catch(() => {});
          }
        } catch (e) {}

        return ownerData;
      }
    } catch (e: any) {
      console.log(
        'Error fetching MY_CLUB_OWNER (/api/club-owner/me):',
        e?.response?.status || e?.message
      );
    }
    return null;
  },

  getClubServices: async (): Promise<string[]> => {
    try {
      const response = await api.get(ENDPOINTS.GET_CLUB_SERVICES);
      const raw = response.data;
      const list = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.services)
          ? raw.services
          : Array.isArray(raw?.data)
            ? raw.data
            : [];
      return list.map((item: any) =>
        typeof item === 'string' ? item : item?.name || item?.title || item?.label || String(item)
      );
    } catch (e: any) {
      console.warn('Error fetching club services:', e?.response?.status || e?.message);
      return [];
    }
  },

  getClubFacilities: async (): Promise<string[]> => {
    try {
      const response = await api.get(ENDPOINTS.GET_CLUB_FACILITIES);
      const raw = response.data;
      const list = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.facilities)
          ? raw.facilities
          : Array.isArray(raw?.data)
            ? raw.data
            : [];
      return list.map((item: any) =>
        typeof item === 'string' ? item : item?.name || item?.title || item?.label || String(item)
      );
    } catch (e: any) {
      console.warn('Error fetching club facilities:', e?.response?.status || e?.message);
      return [];
    }
  },
};
