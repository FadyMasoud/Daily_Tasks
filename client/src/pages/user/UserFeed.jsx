import { useState, useCallback } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/ui/toast';
import CommentsThread from '../../components/CommentsThread';
import Paginator from '../../components/Paginator';
import BottomSheet from '../../components/mobile/BottomSheet';
import useMediaQuery from '../../hooks/useMediaQuery';
import usePagedList, { useInfiniteScroll } from '../../hooks/usePagedList';
import { Heart, MessageCircle, Copy, ImageOff, CheckCheck } from 'lucide-react';

const FEED_PAGE_SIZE = 5;

// ── helpers ───────────────────────────────────────────────────
function timeAgo(dateStr, t) {
  const diff = Math.floor((Date.now() - new Date(dateStr)) / 1000);
  if (diff < 60)    return t('time_just_now');
  if (diff < 3600)  return t('time_minutes_ago', { n: Math.floor(diff / 60) });
  if (diff < 86400) return t('time_hours_ago',   { n: Math.floor(diff / 3600) });
  return t('time_days_ago', { n: Math.floor(diff / 86400) });
}

function Avatar({ name, app }) {
  const letter = name ? name[0].toUpperCase() : '?';
  return (
    <div className={`w-9 h-9 text-sm rounded-full flex items-center justify-center shrink-0 ${
      app ? 'bg-primary/10 text-primary border border-primary/25 font-semibold' : 'bg-primary text-primary-foreground font-bold'
    }`}>
      {letter}
    </div>
  );
}

const POST_CLAMP = 240; // characters shown before "See more" (app cards)

// Gray placeholder card shown while the first page loads (app cards).
export function PostSkeleton() {
  return (
    <div className="bg-card border border-border rounded-2xl p-4 space-y-3 animate-pulse" aria-hidden="true">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-muted" />
        <div className="space-y-2 flex-1">
          <div className="h-3 w-24 rounded-full bg-muted" />
          <div className="h-2.5 w-16 rounded-full bg-muted" />
        </div>
      </div>
      <div className="h-3 w-full rounded-full bg-muted" />
      <div className="h-3 w-4/5 rounded-full bg-muted" />
      <div className="h-10 w-full rounded-xl bg-muted" />
    </div>
  );
}

// ── PostCard ──────────────────────────────────────────────────
// `app` = phone/tablet style: rounded bordered card, pill action buttons,
// "See more" for long posts and comments in a bottom sheet.
function PostCard({ post, currentUser, onLikeToggle, app }) {
  const { t } = useTranslation();
  const [showComments, setShowComments] = useState(false);
  const [commentCount, setCommentCount] = useState(post.comment_count);
  const [copied, setCopied]             = useState(false);
  const [expanded, setExpanded]         = useState(false);
  const [likePop, setLikePop]           = useState(false);

  const toggleComments = () => setShowComments(prev => !prev);

  const handleCopy = () => {
    navigator.clipboard.writeText(post.description).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleLike = () => {
    if (!post.liked_by_me) { setLikePop(true); setTimeout(() => setLikePop(false), 350); }
    onLikeToggle(post.id);
  };

  const isLong = app && post.description.length > POST_CLAMP;
  const text = isLong && !expanded
    ? `${post.description.slice(0, POST_CLAMP).trimEnd()}… `
    : post.description;

  const actionBtn = app
    ? 'flex-1 flex items-center justify-center gap-2 h-11 rounded-xl text-sm font-semibold transition-[color,background-color,transform] active:scale-95 active:bg-muted'
    : 'flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-[color,transform] hover:bg-muted/50 active:scale-95';

  return (
    <article
      className={app
        ? 'bg-card border border-border rounded-2xl shadow-[0_1px_3px_rgba(0,0,0,0.06)] overflow-hidden motion-safe:animate-tab-in [content-visibility:auto] [contain-intrinsic-size:auto_320px]'
        : 'bg-card border border-border rounded-md shadow-sm overflow-hidden'}
    >
      <div className={`flex items-center gap-3 px-4 ${app ? 'pt-4 pb-2.5' : 'pt-4 pb-3'}`}>
        <Avatar name={post.author_name} app={app} />
        <div className="flex-1 min-w-0">
          <p className={`font-semibold text-foreground leading-none ${app ? 'text-[0.95rem]' : 'text-sm'}`}>{post.author_name}</p>
          <p className="text-xs text-muted-foreground mt-1">{timeAgo(post.created_at, t)}</p>
        </div>
      </div>

      <div className="px-4 pb-3">
        <p className={`text-foreground whitespace-pre-wrap break-words ${app ? 'text-[0.95rem] leading-7' : 'text-sm leading-relaxed'}`}>
          {text}
          {isLong && (
            <button
              type="button"
              onClick={() => setExpanded(e => !e)}
              className="text-sm font-semibold text-primary"
            >
              {expanded ? t('see_less') : t('see_more')}
            </button>
          )}
        </p>
      </div>

      {post.image_path ? (
        <div className={app ? 'mx-3 mb-3 rounded-xl overflow-hidden bg-muted' : 'bg-muted border-y border-border overflow-hidden'}>
          <img
            src={post.image_path}
            alt=""
            loading="lazy"
            decoding="async"
            className="w-full max-h-[480px] object-cover"
          />
        </div>
      ) : null}

      {(post.like_count > 0 || commentCount > 0) && (
        <div className={`flex items-center justify-between py-2 text-xs text-muted-foreground border-b border-border ${app ? 'mx-4 px-0' : 'px-4'}`}>
          {post.like_count > 0 && (
            <span className="flex items-center gap-1.5">
              <span className={`${app ? 'w-5 h-5' : 'w-4 h-4'} rounded-full bg-[#8B2020] flex items-center justify-center`}>
                <Heart size={app ? 11 : 9} className="text-white fill-white" />
              </span>
              {post.like_count}
            </span>
          )}
          {commentCount > 0 && (
            <button onClick={toggleComments} className="hover:underline ms-auto py-1">
              {commentCount} {t('comment_action')}
            </button>
          )}
        </div>
      )}

      <div className={app ? 'flex items-center gap-1 p-1.5' : 'flex items-center border-b border-border'}>
        <button
          onClick={handleLike}
          aria-pressed={post.liked_by_me}
          className={`${actionBtn} ${post.liked_by_me ? 'text-[#8B2020]' : 'text-muted-foreground'}`}
        >
          <Heart
            size={app ? 19 : 16}
            className={`${post.liked_by_me ? 'fill-[#8B2020]' : ''} ${likePop ? 'motion-safe:animate-pop' : ''}`}
          />
          {t('like_action')}
        </button>

        <button
          onClick={toggleComments}
          className={`${actionBtn} text-muted-foreground ${app ? '' : 'border-x border-border'}`}
        >
          <MessageCircle size={app ? 19 : 16} />
          {t('comment_action')}
        </button>

        <button
          onClick={handleCopy}
          className={`${actionBtn} ${copied ? 'text-[#3D6B35]' : 'text-muted-foreground'}`}
        >
          {copied ? <CheckCheck size={app ? 19 : 16} /> : <Copy size={app ? 19 : 16} />}
          {copied ? t('copied_text') : t('copy_text')}
        </button>
      </div>

      {app ? (
        <BottomSheet
          open={showComments}
          onClose={() => setShowComments(false)}
          title={commentCount > 0 ? `${t('comments_title')} (${commentCount})` : t('comments_title')}
        >
          <CommentsThread
            postId={post.id}
            currentUser={currentUser}
            initialCount={10}
            pageSize={10}
            onCountChange={setCommentCount}
            scroll
            app
            className="flex flex-col flex-1 min-h-0 px-4 pt-3 pb-3"
          />
        </BottomSheet>
      ) : showComments && (
        <CommentsThread
          postId={post.id}
          currentUser={currentUser}
          initialCount={3}
          pageSize={5}
          onCountChange={setCommentCount}
          className="px-4 py-3 bg-background/50"
        />
      )}
    </article>
  );
}

// ── UserFeed ──────────────────────────────────────────────────
// Posts come from the server one page at a time:
//   large screens → numbered pages; phones → the next page loads as you scroll.
export default function UserFeed() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const { toast } = useToast();
  const isLargeScreen = useMediaQuery('(min-width: 1024px)');

  const fetchPage = useCallback(async (page, limit) => {
    const { data } = await axios.get('/api/posts', { params: { page, limit } });
    return { items: data.posts, total: data.total };
  }, []);

  const feed = usePagedList(fetchPage, {
    pageSize: FEED_PAGE_SIZE,
    infinite: !isLargeScreen,
    onError: () => toast({ title: t('reflection_load_error'), variant: 'destructive' }),
  });
  const { items: posts, setItems: setPosts, total, loading, loadingMore, hasMore } = feed;

  const sentinelRef = useInfiniteScroll(feed.loadMore, hasMore && !loadingMore, posts.length);

  // Optimistic: the heart changes at once; undone if the server refuses.
  const flipLike = (postId) => setPosts(prev => prev.map(p =>
    p.id === postId
      ? { ...p, liked_by_me: !p.liked_by_me, like_count: p.like_count + (p.liked_by_me ? -1 : 1) }
      : p
  ));
  const handleLikeToggle = async (postId) => {
    flipLike(postId);
    try {
      await axios.post(`/api/posts/${postId}/like`);
    } catch {
      flipLike(postId);
      toast({ title: t('like_error'), variant: 'destructive' });
    }
  };

  const changePage = (p) => {
    feed.goToPage(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loading && posts.length === 0) return isLargeScreen ? (
    <div className="py-20 text-center text-muted-foreground">{t('loading')}</div>
  ) : (
    <div className="space-y-3">
      <PostSkeleton /><PostSkeleton />
    </div>
  );

  return (
    <div className="max-w-xl mx-auto">
      <div className="hidden lg:flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-foreground">{t('reflections')}</h1>
        {total > 0 && (
          <span className="text-xs text-muted-foreground">
            {total} {t('reflections').toLowerCase()}
          </span>
        )}
      </div>

      {total === 0 ? (
        <div className="text-center py-20 text-muted-foreground border border-dashed border-border rounded-2xl lg:rounded-md">
          <ImageOff size={40} className="mx-auto mb-3 opacity-30" />
          <p className="text-sm">{t('no_reflections')}</p>
        </div>
      ) : (
        <div className={`space-y-3 lg:space-y-4 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          {posts.map(post => (
            <PostCard
              key={post.id}
              post={post}
              currentUser={user}
              onLikeToggle={handleLikeToggle}
              app={!isLargeScreen}
            />
          ))}

          {isLargeScreen ? (
            <Paginator
              page={feed.page}
              totalPages={feed.totalPages}
              onPageChange={changePage}
              disabled={loading}
            />
          ) : hasMore ? (
            <div ref={sentinelRef} className="pt-1">
              {loadingMore && <PostSkeleton />}
            </div>
          ) : (
            <p className="py-6 text-center text-xs text-muted-foreground">{t('end_of_list')}</p>
          )}
        </div>
      )}
    </div>
  );
}
