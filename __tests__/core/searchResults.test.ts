import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import SearchResults from '../../src/pages/search/results';
import { PagedList } from '../../src/services/PagedList';
import { SearchItem } from '../../src/services/SearchSession';
import { Site } from '../../src/app/sites';

jest.mock('react-native', () => {
  const React = jest.requireActual('react');
  return {
    View: 'View',
    Text: 'Text',
    TouchableOpacity: 'TouchableOpacity',
    ActivityIndicator: 'ActivityIndicator',
    RefreshControl: 'RefreshControl',
    FlatList: React.forwardRef((props: unknown, ref: unknown) => {
      React.useImperativeHandle(ref, () => ({ scrollToOffset: jest.fn() }));
      return React.createElement('FlatList', props);
    }),
    StyleSheet: { create: (value: unknown) => value },
  };
});
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({}) }));
jest.mock('../../src/app/theme', () => ({
  useThemeStyles: (create: (colors: object) => object) => create({}),
  useAppTheme: () => ({ colors: {} }),
}));
jest.mock('../../src/components/live-room-card', () => 'RoomCard');
jest.mock('../../src/components/net-image', () => 'NetImage');
jest.mock('../../src/components/page-status', () => 'PageStatus');
jest.mock('../../src/components/page-loading', () => 'PageLoading');
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const site = { id: 'douyu' } as Site;
const bottom = {
  nativeEvent: {
    contentOffset: { y: 800 },
    contentSize: { height: 1440 },
    layoutMeasurement: { height: 640 },
  },
};
function fixture() {
  const page = jest.fn(async (_page: number) => ({
    items: [
      {
        kind: 'anchor',
        value: { roomId: '1', avatar: '', userName: '测试', liveStatus: true },
      },
    ] as SearchItem[],
    hasMore: true,
  }));
  return { page, paging: new PagedList<SearchItem>(page) };
}
async function mount(paging: PagedList<SearchItem>) {
  await paging.refresh();
  let tree!: Renderer.ReactTestRenderer;
  await act(async () => {
    tree = Renderer.create(
      React.createElement(SearchResults, {
        site,
        paging,
        mode: 1,
        keyword: '测试',
      }),
    );
  });
  await act(async () => {
    tree.root.findAllByType('View' as React.ElementType)[0].props.onLayout({
      nativeEvent: { layout: { width: 402 } },
    });
  });
  return tree;
}

test('layout and platform reappearance cannot prefetch; a user drag to the bottom loads one next page', async () => {
  const { page, paging } = fixture(),
    tree = await mount(paging);
  const list = () => tree.root.findByType('FlatList' as React.ElementType);
  await act(async () => list().props.onScroll(bottom));
  expect(page).toHaveBeenCalledTimes(1);
  await act(async () => {
    list().props.onScrollBeginDrag();
    list().props.onScroll(bottom);
  });
  expect(page.mock.calls.map(args => args[0])).toEqual([1, 2]);
  await act(async () => list().props.onScroll(bottom));
  expect(page).toHaveBeenCalledTimes(2);
  await act(async () => tree.unmount());
});

test('a new query cannot inherit a previous list drag and accidentally fetch page two', async () => {
  const first = fixture(),
    second = fixture(),
    tree = await mount(first.paging);
  const list = () => tree.root.findByType('FlatList' as React.ElementType);
  await act(async () => list().props.onScrollBeginDrag());
  await second.paging.refresh();
  await act(async () => {
    tree.update(
      React.createElement(SearchResults, {
        site,
        paging: second.paging,
        mode: 1,
        keyword: '新查询',
      }),
    );
  });
  await act(async () => list().props.onScroll(bottom));
  expect(second.page).toHaveBeenCalledTimes(1);
  await act(async () => tree.unmount());
});
