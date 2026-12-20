import React, { useState, useEffect } from 'react';
import { Platform } from 'react-native';
import { OtherSettingsView } from './other-settings-view';
import { LocalStorageService } from '../../services/LocalStorageService';
import {
  appLog,
  exportLogFile,
  logExportFeedback,
} from '../../services/logNative';
import type { LogFile } from '../../services/AppLog';
import { useInTreeDialog } from '../../components/use-in-tree-dialog';
import { useSourceToast } from '../../components/source-toast';
import {
  pickConfigurationFile,
  saveConfigurationFile,
  configurationExportFeedback,
  UnsupportedConfigurationFileError,
} from '../../services/configurationFiles';

const OtherSettingsPage = () => {
  const storage = LocalStorageService.getInstance();
  const { dialog, showMessage, confirm } = useInTreeDialog();
  const showToast = useSourceToast();
  const [fileBusy, setFileBusy] = useState(false);

  const [customPlayerOutput, setCustomPlayerOutput] = useState(false);
  const [videoOutputDriver, setVideoOutputDriver] = useState('libmpv');
  const [audioOutputDriver, setAudioOutputDriver] = useState('audiounit');
  const [videoHardwareDecoder, setVideoHardwareDecoder] = useState('auto');
  const [logEnable, setLogEnable] = useState(false);
  const [logFiles, setLogFiles] = useState<LogFile[]>([]);
  const [logError, setLogError] = useState('');

  useEffect(() => {
    loadSettings();
    void loadLogFiles();
  }, []);

  const loadLogFiles = async () => {
    try {
      setLogFiles(await appLog.listFiles());
      setLogError('');
    } catch (error) {
      setLogError(error instanceof Error ? error.message : '日志读取失败');
    }
  };
  const handleLogExport = async (file: LogFile, action: 'save' | 'share') => {
    if (fileBusy) return;
    setFileBusy(true);
    try {
      const result = await exportLogFile(file.name, action);
      const message = logExportFeedback(action, result);
      if (message) showToast(message);
    } catch (error) {
      showToast(error instanceof Error ? error.message : '日志导出失败');
    } finally {
      setFileBusy(false);
    }
  };
  const handleLogClear = async () => {
    if (fileBusy) return;
    setFileBusy(true);
    try {
      await appLog.clear();
      await loadLogFiles();
    } catch (error) {
      showToast(error instanceof Error ? error.message : '清空日志失败');
    } finally {
      setFileBusy(false);
    }
  };

  const loadSettings = async () => {
    setCustomPlayerOutput(
      await storage.getValue(LocalStorageService.kCustomPlayerOutput, false),
    );
    setVideoOutputDriver(
      await storage.getValue(
        LocalStorageService.kVideoOutputDriver,
        Platform.OS === 'android' ? 'gpu' : 'libmpv',
      ),
    );
    setAudioOutputDriver(
      await storage.getValue(
        LocalStorageService.kAudioOutputDriver,
        Platform.OS === 'ios'
          ? 'audiounit'
          : Platform.OS === 'android'
            ? 'audiotrack'
            : 'coreaudio',
      ),
    );
    setVideoHardwareDecoder(
      await storage.getValue(
        LocalStorageService.kVideoHardwareDecoder,
        Platform.OS === 'android' ? 'auto-safe' : 'auto',
      ),
    );
    setLogEnable(await storage.getValue(LocalStorageService.kLogEnable, false));
  };

  const handleExportConfig = async () => {
    if (fileBusy) return;
    setFileBusy(true);
    try {
      const saved = await saveConfigurationFile(
        await storage.exportConfiguration(),
      );
      showToast(configurationExportFeedback(saved));
    } catch (error) {
      showToast(`导出失败:${error instanceof Error ? error.message : error}`);
    } finally {
      setFileBusy(false);
    }
  };

  const handleImportConfig = async () => {
    if (fileBusy) return;
    setFileBusy(true);
    try {
      const data = await pickConfigurationFile();
      if (!data) return;
      if (
        data.platform !== Platform.OS &&
        !(await confirm('平台不匹配', '导入配置文件平台不匹配,是否继续导入?'))
      )
        return;
      await storage.importConfiguration(data);
      showToast('导入成功,重启生效');
    } catch (error) {
      showToast(
        error instanceof UnsupportedConfigurationFileError
          ? '不支持的配置文件'
          : `导入失败:${error instanceof Error ? error.message : error}`,
      );
    } finally {
      setFileBusy(false);
    }
  };

  const handleResetConfig = async () => {
    if (fileBusy || !(await confirm('重置配置', '是否重置所有配置为默认值?')))
      return;
    try {
      await storage.resetConfiguration();
      await loadSettings();
      showToast('重置成功,重启生效');
    } catch (error) {
      showToast(`重置失败:${error instanceof Error ? error.message : error}`);
    }
  };

  return (
    <OtherSettingsView
      customPlayerOutput={customPlayerOutput}
      videoOutputDriver={videoOutputDriver}
      audioOutputDriver={audioOutputDriver}
      videoHardwareDecoder={videoHardwareDecoder}
      logEnable={logEnable}
      logFiles={logFiles}
      logError={logError}
      fileBusy={fileBusy}
      onCustomPlayerOutput={async value => {
        setCustomPlayerOutput(value);
        await storage.setValue(LocalStorageService.kCustomPlayerOutput, value);
      }}
      onVideoOutputDriver={async value => {
        setVideoOutputDriver(value);
        await storage.setValue(LocalStorageService.kVideoOutputDriver, value);
      }}
      onAudioOutputDriver={async value => {
        setAudioOutputDriver(value);
        await storage.setValue(LocalStorageService.kAudioOutputDriver, value);
      }}
      onVideoHardwareDecoder={async value => {
        setVideoHardwareDecoder(value);
        await storage.setValue(
          LocalStorageService.kVideoHardwareDecoder,
          value,
        );
      }}
      onLogEnable={async value => {
        try {
          await storage.setValue(LocalStorageService.kLogEnable, value);
          setLogEnable(value);
          await appLog.setEnabled(value);
          await loadLogFiles();
        } catch (error) {
          await showMessage(
            '错误',
            error instanceof Error ? error.message : '日志设置失败',
          );
        }
      }}
      onExportConfig={handleExportConfig}
      onImportConfig={handleImportConfig}
      onResetConfig={handleResetConfig}
      onLogClear={handleLogClear}
      onLogExport={handleLogExport}
      dialog={dialog}
    />
  );
};
export default OtherSettingsPage;
