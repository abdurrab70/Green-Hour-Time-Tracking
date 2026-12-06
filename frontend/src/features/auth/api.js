import { createApi } from "@reduxjs/toolkit/query/react";
import { axiosBaseQuery } from "../../app/axiosBaseQuery";

export const api = createApi({
  reducerPath: "greenhourApi",
  baseQuery: axiosBaseQuery(),
  tagTypes: ["Auth", "Session", "History", "Reports"],
  endpoints: (builder) => ({
    getMe: builder.query({ query: () => "/auth/me", providesTags: ["Auth"] }),
    register: builder.mutation({ query: (body) => ({ url: "/auth/register", method: "POST", data: body }), invalidatesTags: ["Auth"] }),
    login: builder.mutation({ query: (body) => ({ url: "/auth/login", method: "POST", data: body }), invalidatesTags: ["Auth"] }),
    googleLogin: builder.mutation({ query: (credential) => ({ url: "/auth/google", method: "POST", data: { credential } }), invalidatesTags: ["Auth"] }),
    logout: builder.mutation({ query: () => ({ url: "/auth/logout", method: "POST" }), invalidatesTags: ["Auth", "Session", "History", "Reports"] }),
    forgotPassword: builder.mutation({ query: (body) => ({ url: "/auth/forgot-password", method: "POST", data: body }) }),
    resetPassword: builder.mutation({ query: (body) => ({ url: "/auth/reset-password", method: "POST", data: body }) }),
    magicLogin: builder.mutation({ query: (token) => ({ url: `/auth/magic-login/${encodeURIComponent(token)}`, method: "GET" }), invalidatesTags: ["Auth"] }),
    getActiveSession: builder.query({ query: () => "/sessions/active", providesTags: ["Session"] }),
    startSession: builder.mutation({ query: (body) => ({ url: "/sessions/start", method: "POST", data: body }), invalidatesTags: ["Session", "Reports", "History"] }),
    pauseSession: builder.mutation({ query: () => ({ url: "/sessions/pause", method: "POST" }), invalidatesTags: ["Session", "Reports"] }),
    resumeSession: builder.mutation({ query: () => ({ url: "/sessions/resume", method: "POST" }), invalidatesTags: ["Session", "Reports"] }),
    stopSession: builder.mutation({ query: (body) => ({ url: "/sessions/stop", method: "POST", data: body }), invalidatesTags: ["Session", "Reports", "History"] }),
    getHistory: builder.query({ query: () => "/sessions/history?limit=30", providesTags: ["History"] }),
    deleteSession: builder.mutation({ query: (id) => ({ url: `/sessions/${id}`, method: "DELETE" }), invalidatesTags: ["History", "Reports"] }),
    getReports: builder.query({ query: (timezone) => `/reports?timezone=${encodeURIComponent(timezone)}`, providesTags: ["Reports"] }),
  }),
});

export const {
  useGetMeQuery, useRegisterMutation, useLoginMutation, useGoogleLoginMutation, useLogoutMutation,
  useForgotPasswordMutation, useResetPasswordMutation, useMagicLoginMutation,
  useGetActiveSessionQuery, useStartSessionMutation, usePauseSessionMutation, useResumeSessionMutation,
  useStopSessionMutation, useGetHistoryQuery, useDeleteSessionMutation, useGetReportsQuery,
} = api;
