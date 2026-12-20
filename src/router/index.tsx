import React from 'react';
import {
  createStackNavigator,
  CardStyleInterpolators,
} from '@react-navigation/stack';
import * as routerConf from '../pages';

const RootStack = createStackNavigator();

// 动态注册表由 React Navigation 注入 route/navigation；具体页面保留各自参数类型。
export const allPages: Record<string, React.ComponentType<any>> = routerConf;
export const routers = Object.keys(allPages);

/** 单个 JS Stack 承载全部路由，转场保持在宿主页根树内。 */
export default function createRouter(): React.ComponentType<any> {
  function Router() {
    return (
      <RootStack.Navigator
        initialRouteName={'indexed'}
        screenOptions={{
          headerMode: 'screen',
          headerShown: false,
        }}
      >
        {routers.map(name => {
          const PageComponent = allPages[name as keyof typeof allPages];
          if (PageComponent === undefined) {
            return undefined;
          }
          return (
            <RootStack.Screen
              key={name}
              name={name}
              component={PageComponent}
              options={{
                cardStyleInterpolator: CardStyleInterpolators.forHorizontalIOS,
              }}
            />
          );
        })}
      </RootStack.Navigator>
    );
  }

  return Router;
}
