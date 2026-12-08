import { createApi } from "@reduxjs/toolkit/query/react";
import { axiosBaseQuery } from "../../app/axiosBaseQuery";

export const api = createApi({
  reducerPath: "greenhourApi",
  baseQuery: axiosBaseQuery(),
  tagTypes: ["Auth", "Session", "History", "Reports"],
  endpoints: (builder) => ({
    getMe: builder.query({ query: () => "/auth/me", providesTags: ["Auth"] }),
    sendContactMessage: builder.mutation({ query: (body) => ({ url: "/contact", method: "POST", data: body }) }),
    register: builder.mutation({ query: (body) => ({ url: "/auth/register", method: "POST", data: body }), invalidatesTags: ["Auth"] }),
    login: builder.mutation({ query: (body) => ({ url: "/auth/login", method: "POST", data: body }), invalidatesTags: ["Auth"] }),
    googleLogin: builder.mutation({ query: (credential) => ({ url: "/auth/google", method: "POST", data: { credential } }), invalidatesTags: ["Auth"] }),
    logout: builder.mutation({ query: () => ({ url: "/auth/logout", method: "POST" }), invalidatesTags: ["Auth", "Session", "History", "Reports"] }),
    forgotPassword: builder.mutation({ query: (body) => ({ url: "/auth/forgot-password", method: "POST", data: body }) }),
    resetPassword: builder.mutation({ query: (body) => ({ url: "/auth/reset-password", method: "POST", data: body }) }),
    magicLogin: builder.mutation({ query: (token) => ({ url: `/auth/magic-login/${encodeURIComponent(token)}`, method: "GET" }), invalidatesTags: ["Auth"] }),
    getActiveSession: builder.query({ query: () => "/sessions/active", providesTags: ["Session"] }),
    startSession: builder.mutation({
      query: (body) => ({ url: "/sessions/start", method: "POST", data: body }),
      async onQueryStarted(body, { dispatch, queryFulfilled }) {
        const startedAt = new Date().toISOString();
        const optimistic = dispatch(
          api.util.updateQueryData("getActiveSession", undefined, (draft) => {
            draft.session = {
              _id: "optimistic-running-session",
              status: "running",
              startedAt,
              activeStartedAt: startedAt,
              durationMs: 0,
              liveDurationMs: 0,
              timezone: body.timezone || "UTC",
            };
          }),
        );
        try {
          await queryFulfilled;
        } catch {
          optimistic.undo();
        }
      },
      invalidatesTags: ["Session", "Reports", "History"],
    }),
    pauseSession: builder.mutation({ query: () => ({ url: "/sessions/pause", method: "POST" }), invalidatesTags: ["Session", "Reports"] }),
    resumeSession: builder.mutation({ query: () => ({ url: "/sessions/resume", method: "POST" }), invalidatesTags: ["Session", "Reports"] }),
    stopSession: builder.mutation({ query: (body) => ({ url: "/sessions/stop", method: "POST", data: body }), invalidatesTags: ["Session", "Reports", "History"] }),
    getHistory: builder.query({
      // Fetch only the current calendar year's records. The existing API
      // already supports pagination, so no backend change is required.
      async queryFn(_arg, _api, _extraOptions, baseQuery) {
        const yearStart = new Date(new Date().getFullYear(), 0, 1).getTime();
        const sessions = [];
        let page = 1;
        let pages = 1;
        do {
          const result = await baseQuery({
            url: `/sessions/history?page=${page}&limit=100`,
          });
          if (result.error) return { error: result.error };
          const batch = result.data?.sessions || [];
          sessions.push(...batch);
          pages = result.data?.pagination?.pages || page;
          const oldest = batch.length
            ? Math.min(...batch.map((item) => new Date(item.startedAt).getTime()))
            : 0;
          if (!batch.length || oldest < yearStart) break;
          page += 1;
        } while (page <= pages);
        return {
          data: {
            success: true,
            sessions: sessions.filter(
              (item) => new Date(item.startedAt).getTime() >= yearStart,
            ),
            pagination: { page: 1, limit: sessions.length, total: sessions.length, pages: 1 },
          },
        };
      },
      providesTags: ["History"],
    }),
    deleteSession: builder.mutation({ query: (id) => ({ url: `/sessions/${id}`, method: "DELETE" }), invalidatesTags: ["History", "Reports"] }),
    getReports: builder.query({ query: (timezone) => `/reports?timezone=${encodeURIComponent(timezone)}`, providesTags: ["Reports"] }),
  }),
});

export const {
  useGetMeQuery, useRegisterMutation, useLoginMutation, useGoogleLoginMutation, useLogoutMutation, useSendContactMessageMutation,
  useForgotPasswordMutation, useResetPasswordMutation, useMagicLoginMutation,
  useGetActiveSessionQuery, useStartSessionMutation, usePauseSessionMutation, useResumeSessionMutation,
  useStopSessionMutation, useGetHistoryQuery, useDeleteSessionMutation, useGetReportsQuery,
} = api;
