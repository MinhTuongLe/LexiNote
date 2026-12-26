import { dashboardApi } from './dashboardApi';

export interface AdminDeckWord {
  word: string;
  meaningVi: string;
  type?: string;
  phonetic?: string;
  example?: string;
  audioUrl?: string;
}

export interface AdminDeck {
  id: number;
  title: string;
  description?: string | null;
  category: string;
  level?: string | null;
  coverImage?: string | null;
  wordCount?: number;
  words?: AdminDeckWord[];
}

export const decksApi = dashboardApi.injectEndpoints({
  endpoints: (builder) => ({
    getAdminDecks: builder.query<{ success: boolean; data: AdminDeck[] }, { category?: string; search?: string } | void>({
      query: (params) => ({ url: '/decks/curated', params: params || undefined }),
      providesTags: ['Decks'],
    }),
    getAdminDeckById: builder.query<{ success: boolean; data: AdminDeck }, number>({
      query: (id) => `/decks/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Decks', id }],
    }),
    createAdminDeck: builder.mutation<
      { success: boolean; data: AdminDeck },
      Omit<AdminDeck, 'id' | 'wordCount' | 'words'> & { words: AdminDeckWord[] }
    >({
      query: (body) => ({ url: '/decks', method: 'POST', body }),
      invalidatesTags: ['Decks'],
    }),
    updateAdminDeck: builder.mutation<
      { success: boolean; data: AdminDeck },
      { id: number; data: Partial<Omit<AdminDeck, 'id' | 'wordCount'>> }
    >({
      query: ({ id, data }) => ({ url: `/decks/${id}`, method: 'PATCH', body: data }),
      invalidatesTags: (_result, _error, { id }) => ['Decks', { type: 'Decks', id }],
    }),
    deleteAdminDeck: builder.mutation<{ success: boolean; id: number }, number>({
      query: (id) => ({ url: `/decks/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Decks'],
    }),
  }),
});

export const {
  useGetAdminDecksQuery,
  useGetAdminDeckByIdQuery,
  useCreateAdminDeckMutation,
  useUpdateAdminDeckMutation,
  useDeleteAdminDeckMutation,
} = decksApi;
