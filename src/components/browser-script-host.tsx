import { useEffect, useState } from 'react';
import { View } from 'react-native';
import WebView from 'react-native-webview';
import {
  BrowserScriptClient,
  BrowserScriptJob,
  browserScriptClient,
  browserScriptSource,
} from '../services/BrowserScript';

/** Web scripts stay in this miniapp tree and never own the app's status bar. */
export default function BrowserScriptHost({
  client = browserScriptClient,
}: {
  client?: BrowserScriptClient;
}) {
  const [job, setJob] = useState<BrowserScriptJob>();
  useEffect(() => client.attach(setJob), [client]);
  if (!job) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
    >
      <WebView
        key={job.id}
        source={
          job.request.url === 'about:blank'
            ? {
                html: '<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>',
              }
            : { uri: job.request.url }
        }
        autoManageStatusBarEnabled={false}
        allowsFullscreenVideo={false}
        mediaPlaybackRequiresUserAction
        injectedJavaScript={browserScriptSource(job)}
        onMessage={event => client.receive(job.id, event.nativeEvent.data)}
        onError={() => client.fail(job.id)}
        onHttpError={() => client.fail(job.id)}
        onShouldStartLoadWithRequest={request =>
          /^https:\/\//i.test(request.url) || request.url === 'about:blank'
        }
      />
    </View>
  );
}
