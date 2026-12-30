import type { PageDto, PostDto } from '@sanmoove/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import { request } from '../../shared/api/http.ts';

export const usePage = (slug: string) =>
  useQuery({
    queryKey: ['page', slug],
    queryFn: () => request<PageDto>(`/pages/${encodeURIComponent(slug)}`),
  });

export const usePosts = () =>
  useQuery({ queryKey: ['posts'], queryFn: () => request<PostDto[]>('/posts') });

export const usePost = (slug: string) =>
  useQuery({
    queryKey: ['post', slug],
    queryFn: () => request<PostDto>(`/posts/${encodeURIComponent(slug)}`),
  });

export const useSubscribe = () =>
  useMutation({
    mutationFn: (input: { email: string; consent: true }) =>
      request<void>('/newsletter', { method: 'POST', body: input }),
  });
