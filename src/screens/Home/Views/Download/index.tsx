import { useCallback } from 'react'
import { FlatList, TouchableOpacity, View } from 'react-native'
import Text from '@/components/common/Text'
import { Icon } from '@/components/common/Icon'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { useDownloadList } from '@/store/download/hook'
import { DOWNLOAD_STATUS } from '@/store/download/state'
import downloadActions from '@/store/download/action'
import {
  pauseAllDownloads,
  pauseDownloadTask,
  removeDownloadTask,
  resumeDownloadTask,
  startAllDownloads,
} from '@/core/download'
import { formatDownloadSize } from '@/core/download/utils'
import { confirmDialog, createStyle, toast } from '@/utils/tools'
import { BorderWidths } from '@/theme'
import { LIST_IDS } from '@/config/constant'
import { addTempPlayList } from '@/core/player/tempPlayList'
import { playNext } from '@/core/player/player'
import playerState from '@/store/player/state'

const DownloadItem = ({ item }: { item: LX.Download.ListItem }) => {
  const theme = useTheme()
  const t = useI18n()

  const handlePlay = () => {
    addTempPlayList([{ listId: LIST_IDS.DOWNLOAD, musicInfo: item }])
    if (playerState.playMusicInfo.musicInfo) {
      void playNext()
    }
  }

  const handleToggle = () => {
    if (item.status === DOWNLOAD_STATUS.RUN || item.status === DOWNLOAD_STATUS.WAITING) {
      pauseDownloadTask(item.id)
    } else if (item.status === DOWNLOAD_STATUS.PAUSE || item.status === DOWNLOAD_STATUS.ERROR) {
      resumeDownloadTask(item.id)
    } else if (item.status === DOWNLOAD_STATUS.COMPLETED) {
      handlePlay()
    }
  }

  const handleRemove = () => {
    void confirmDialog({
      message: t('download_remove_tip', { name: item.metadata.musicInfo.name }),
      cancelButtonText: t('download_remove_task_only'),
      confirmButtonText: t('download_remove_with_file'),
    }).then((deleteFile) => {
      void removeDownloadTask([item.id], deleteFile)
    })
  }

  const isRunning = item.status === DOWNLOAD_STATUS.RUN
  const isWaiting = item.status === DOWNLOAD_STATUS.WAITING
  const isCompleted = item.status === DOWNLOAD_STATUS.COMPLETED
  const isError = item.status === DOWNLOAD_STATUS.ERROR

  const sizeText = item.total > 0
    ? `${formatDownloadSize(item.downloaded)} / ${formatDownloadSize(item.total)}`
    : (item.downloaded > 0 ? formatDownloadSize(item.downloaded) : '')

  return (
    <View style={[styles.item, { borderBottomColor: theme['c-border-background'] }]}>
      <TouchableOpacity style={styles.itemMain} onPress={handleToggle} activeOpacity={0.7}>
        <View style={styles.itemHeader}>
          <Text size={15} numberOfLines={1} style={styles.itemName} color={theme['c-font']}>
            {item.metadata.musicInfo.name}
          </Text>
          <View style={[styles.qualityTag, { borderColor: theme['c-primary-light-200-alpha-500'] }]}>
            <Text size={10} color={theme['c-primary-font']}>{item.metadata.quality.toUpperCase()}</Text>
          </View>
        </View>
        <Text size={12} numberOfLines={1} color={theme['c-font-label']} style={styles.itemSinger}>
          {item.metadata.musicInfo.singer}
        </Text>
        <View style={[styles.progressTrack, { backgroundColor: theme['c-primary-light-600-alpha-800'] }]}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${item.progress}%`,
                backgroundColor: isError ? theme['c-badge-primary'] : theme['c-primary'],
              },
            ]}
          />
        </View>
        <View style={styles.itemFooter}>
          <Text size={11} color={isError ? theme['c-badge-primary'] : theme['c-font-label']} numberOfLines={1} style={styles.statusText}>
            {item.statusText}{isRunning && item.speed ? ` · ${item.speed}` : ''}
          </Text>
          <Text size={11} color={theme['c-font-label']}>
            {sizeText ? `${sizeText} (${item.progress}%)` : `${item.progress}%`}
          </Text>
        </View>
      </TouchableOpacity>
      <View style={styles.itemActions}>
        <TouchableOpacity style={styles.actionBtn} onPress={handleToggle}>
          <Icon
            name={isCompleted ? 'play' : (isRunning || isWaiting ? 'pause' : 'play')}
            size={18}
            color={theme['c-primary-font']}
          />
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionBtn} onPress={handleRemove}>
          <Icon name="remove" size={18} color={theme['c-font-label']} />
        </TouchableOpacity>
      </View>
    </View>
  )
}

export default () => {
  const theme = useTheme()
  const t = useI18n()
  const list = useDownloadList()

  const renderItem = useCallback(({ item }: { item: LX.Download.ListItem }) => {
    return <DownloadItem item={item} />
  }, [])

  const keyExtractor = useCallback((item: LX.Download.ListItem) => item.id, [])

  const handleClearCompleted = () => {
    const completedCount = list.filter(i => i.status === DOWNLOAD_STATUS.COMPLETED).length
    if (!completedCount) {
      toast(t('download_no_completed'))
      return
    }
    downloadActions.clearTasks(DOWNLOAD_STATUS.COMPLETED)
  }

  return (
    <View style={styles.container}>
      <View style={[styles.toolbar, { borderBottomColor: theme['c-border-background'] }]}>
        <Text size={13} color={theme['c-font-label']}>
          {t('download_total_count', { num: list.length })}
        </Text>
        <View style={styles.toolbarActions}>
          <TouchableOpacity style={[styles.toolBtn, { borderColor: theme['c-border-background'] }]} onPress={startAllDownloads}>
            <Text size={12} color={theme['c-primary-font']}>{t('download_start_all')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.toolBtn, { borderColor: theme['c-border-background'] }]} onPress={pauseAllDownloads}>
            <Text size={12} color={theme['c-font']}>{t('download_pause_all')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.toolBtn, { borderColor: theme['c-border-background'] }]} onPress={handleClearCompleted}>
            <Text size={12} color={theme['c-font-label']}>{t('download_clear_completed')}</Text>
          </TouchableOpacity>
        </View>
      </View>
      {
        list.length === 0
          ? (
              <View style={styles.empty}>
                <Icon name="download-2" size={40} color={theme['c-font-label']} />
                <Text size={14} color={theme['c-font-label']} style={styles.emptyText}>
                  {t('download_empty_tip')}
                </Text>
              </View>
            )
          : (
              <FlatList
                data={list}
                renderItem={renderItem}
                keyExtractor={keyExtractor}
                style={styles.list}
              />
            )
      }
    </View>
  )
}

const styles = createStyle({
  container: {
    flex: 1,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: BorderWidths.normal,
  },
  toolbarActions: {
    flexDirection: 'row',
    gap: 8,
  },
  toolBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 4,
    borderWidth: BorderWidths.normal,
  },
  list: {
    flex: 1,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: BorderWidths.normal,
  },
  itemMain: {
    flex: 1,
    marginRight: 8,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  itemName: {
    flexShrink: 1,
    fontWeight: '500',
  },
  qualityTag: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 3,
    borderWidth: BorderWidths.normal,
  },
  itemSinger: {
    marginTop: 2,
    marginBottom: 6,
  },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  itemFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  statusText: {
    flex: 1,
    marginRight: 8,
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionBtn: {
    padding: 8,
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  emptyText: {
    marginTop: 12,
    textAlign: 'center',
  },
})
