import React, { ReactNode, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

interface SitePagerProps {
  siteIds: string[];
  index: number;
  onIndexChange: (index: number) => void;
  renderPage: (id: string, active: boolean) => ReactNode;
  scrollEnabled?: boolean;
}

/** 对应 Flutter TabBarView + KeepAliveWrapper：支持横滑且保留已访问站点的滚动和数据。 */
export default function SitePager({
  siteIds,
  index,
  onIndexChange,
  renderPage,
  scrollEnabled = true,
}: SitePagerProps) {
  const pager = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(0);
  const [visited, setVisited] = useState<Set<string>>(() => new Set());
  const currentId = siteIds[index];

  useEffect(() => {
    if (currentId)
      setVisited(previous =>
        previous.has(currentId) ? previous : new Set([...previous, currentId]),
      );
  }, [currentId]);

  useEffect(() => {
    pager.current?.scrollTo({ x: index * width, animated: false });
  }, [index, width]);

  return (
    <View
      style={styles.container}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
    >
      {width > 0 && (
        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          scrollEnabled={scrollEnabled}
          bounces={false}
          showsHorizontalScrollIndicator={false}
          onScrollBeginDrag={() => {
            // 在手指滑动时先创建相邻页，避免滑到一半显示空白；之后不卸载。
            setVisited(
              previous =>
                new Set([
                  ...previous,
                  ...siteIds.slice(Math.max(0, index - 1), index + 2),
                ]),
            );
          }}
          onMomentumScrollEnd={event => {
            const next = Math.max(
              0,
              Math.min(
                siteIds.length - 1,
                Math.round(event.nativeEvent.contentOffset.x / width),
              ),
            );
            setVisited(
              previous => new Set([...previous, siteIds[index], siteIds[next]]),
            );
            onIndexChange(next);
          }}
        >
          {siteIds.map((id, pageIndex) => (
            <View
              key={id}
              style={{ width }}
              accessibilityElementsHidden={pageIndex !== index}
              importantForAccessibility={
                pageIndex === index ? 'auto' : 'no-hide-descendants'
              }
            >
              {(visited.has(id) || pageIndex === index) &&
                renderPage(id, pageIndex === index)}
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ container: { flex: 1 } });
