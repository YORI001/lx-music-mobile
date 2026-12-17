import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { ScrollView, TouchableOpacity, View } from 'react-native'
import Dialog, { type DialogType } from '@/components/common/Dialog'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { useI18n } from '@/lang'
import { createStyle } from '@/utils/tools'
import { startDownloadTasks } from '@/core/download'
import { BorderWidths } from '@/theme'

export interface MusicDownloadModalProps {
  onDownload?: () => void
}

export interface MusicDownloadModalType {
  show: (musicInfos: LX.Music.MusicInfoOnline | LX.Music.MusicInfoOnline[]) => void
}

const QUALITY_LIST: LX.Quality[] = ['128k', '320k', 'flac', 'flac24bit']

const QUALITY_LABELS: Record<LX.Quality, string> = {
  '128k': '标准音质 (128k MP3)',
  '192k': '高品音质 (192k MP3)',
  '320k': '极高音质 (320k MP3)',
  flac: '无损音质 (FLAC)',
  flac24bit: 'Hi-Res 无损 (FLAC 24bit)',
  ape: 'APE 无损',
  wav: 'WAV 无损',
}

export default forwardRef<MusicDownloadModalType, MusicDownloadModalProps>(({ onDownload }, ref) => {
  const t = useI18n()
  const theme = useTheme()
  const dialogRef = useRef<DialogType>(null)
  const [musicInfos, setMusicInfos] = useState<LX.Music.MusicInfoOnline[]>([])

  useImperativeHandle(ref, () => ({
    show(infos) {
      const list = Array.isArray(infos) ? infos : [infos]
      setMusicInfos(list)
      requestAnimationFrame(() => {
        dialogRef.current?.setVisible(true)
      })
    },
  }))

  const handleHide = () => {
    requestAnimationFrame(() => {
      setMusicInfos([])
    })
  }

  const handleSelectQuality = (quality?: LX.Quality) => {
    const list = [...musicInfos]
    dialogRef.current?.setVisible(false)
    if (list.length) {
      void startDownloadTasks(list, quality)
      onDownload?.()
    }
  }

  const isSingle = musicInfos.length === 1
  const singleMusic = isSingle ? musicInfos[0] : null

  const qualityOptions = useMemo(() => {
    if (!singleMusic) {
      return QUALITY_LIST.map(type => ({ type, size: null as string | null }))
    }
    const available = singleMusic.meta?.qualitys ?? []
    if (available.length) return available
    return QUALITY_LIST.map(type => ({ type, size: null as string | null }))
  }, [singleMusic])

  return (
    <Dialog ref={dialogRef} onHide={handleHide}>
      <View style={styles.content}>
        <Text size={16} style={styles.title} color={theme['c-font']}>
          {singleMusic ? `${singleMusic.name} - ${singleMusic.singer}` : t('download_multi_title', { num: musicInfos.length })}
        </Text>
        <ScrollView style={styles.list}>
          <TouchableOpacity
            style={[styles.btn, { borderColor: theme['c-border-background'], backgroundColor: theme['c-primary-light-400-alpha-700'] }]}
            onPress={() => { handleSelectQuality(undefined) }}
          >
            <Text size={14} color={theme['c-primary-font']}>{t('download_quality_auto')}</Text>
          </TouchableOpacity>
          {qualityOptions.map(q => (
            <TouchableOpacity
              key={q.type}
              style={[styles.btn, { borderColor: theme['c-border-background'] }]}
              onPress={() => { handleSelectQuality(q.type) }}
            >
              <Text size={14} color={theme['c-font']}>
                {QUALITY_LABELS[q.type] || q.type}{q.size ? ` (${q.size})` : ''}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    </Dialog>
  )
})

const styles = createStyle({
  content: {
    padding: 15,
    maxHeight: 400,
  },
  title: {
    fontWeight: 'bold',
    marginBottom: 12,
  },
  list: {
    flexGrow: 0,
  },
  btn: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 6,
    borderWidth: BorderWidths.normal,
    marginBottom: 8,
  },
})
