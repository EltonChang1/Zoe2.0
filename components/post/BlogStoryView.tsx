import { Image } from "expo-image";
import { ScrollView, View } from "react-native";

import {
  Body,
  Headline,
  LabelCaps,
} from "@/components/ui/Text";
import {
  CuratorHeader,
  DiscussionSection,
  InteractionBar,
  PostTopBar,
  RestaurantSocialSummary,
  TagRow,
} from "@/components/post/PostChrome";
import type { Comment, Post } from "@/data/types";
import { getUser } from "@/data/users";
import type { PostInteraction } from "./types";

/**
 * Blog / life post detail.
 * Image-led and author-led: no object CTA, no ranking strip.
 */
export function BlogStoryView({
  post,
  comments,
  interaction,
}: {
  post: Post;
  comments: Comment[];
  interaction?: PostInteraction;
}) {
  const author = getUser(post.authorId);

  return (
    <View className="flex-1 bg-background">
      <PostTopBar onMore={interaction?.onMore} />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingTop: 96, paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="px-5 gap-6">
          <CuratorHeader
            author={author}
            publishedAt={post.publishedAt}
            saved={interaction?.saved}
            onToggleSave={interaction?.onToggleSave}
            onPressAuthor={interaction?.onPressAuthor}
          />

          <View className="rounded-xl overflow-hidden bg-surface-container-low">
            <Image
              source={{ uri: post.imageUrl }}
              style={{ aspectRatio: post.aspect === "wide" ? 16 / 10 : 4 / 5 }}
              contentFit="cover"
              transition={260}
              className="w-full"
            />
          </View>

          <View className="px-2 gap-3">
            <LabelCaps>Blog</LabelCaps>
            <Headline className="text-[28px] leading-[32px]">
              {post.headline}
            </Headline>
            <Body className="text-[15px] leading-[22px]">{post.caption}</Body>
            <View className="pt-2">
              <TagRow tags={post.tags} />
            </View>
            <RestaurantSocialSummary post={post} />
          </View>

          <InteractionBar
            likes={interaction?.likes ?? post.likes}
            comments={interaction?.comments ?? post.comments}
            liked={interaction?.liked}
            onToggleLike={interaction?.onToggleLike}
            onShare={interaction?.onShare}
          />
        </View>

        <View className="px-5 mt-10">
          <DiscussionSection
            post={post}
            comments={comments}
            variant="notes"
            viewerAvatar={interaction?.viewerAvatar}
            viewerId={interaction?.viewerId}
            canPost={interaction?.canPost ?? true}
            onSubmit={interaction?.onSubmitComment}
            submitting={interaction?.submittingComment}
            onDelete={interaction?.onDeleteComment}
            onPressAuthor={interaction?.onPressCommentAuthor}
            loadingInitial={interaction?.loadingComments}
            hasMore={interaction?.hasMoreComments}
            loadingMore={interaction?.loadingMoreComments}
            onLoadMore={interaction?.onLoadMoreComments}
          />
        </View>
      </ScrollView>
    </View>
  );
}
