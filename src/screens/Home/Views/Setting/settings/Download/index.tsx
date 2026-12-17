import { memo, useRef } from 'react'
import { StyleSheet, View } from 'react-native'
import Section from '../../components/Section'
import SubTitle from '../../components/SubTitle'
import CheckBoxItem from '../../components/CheckBoxItem'
import CheckBox from '@/components/common/CheckBox'
import Button from '../../components/Button'
import Text from '@/components/common/Text'
import ChoosePath, { type ChoosePathType } from '@/components/common/ChoosePath'
import { useI18n } from '@/lang'
import { useSettingValue } from '@/store/setting/hook'
import { updateSetting } from '@/core/common'
import { getDefaultSavePath } from '@/core/download/utils'
import { useTheme } from '@/store/theme/hook'

const QUALITY_OPTIONS: Array<{ id: LX.Quality | 'auto', labelKey?: 'setting_download_quality_auto', label?: string }> = [
  { id: 'auto', labelKey: 'setting_download_quality_auto' },
  { id: '128k', label: '128k' },
  { id: '320k', label: '320k' },
  { id: 'flac', label: 'FLAC' },
  { id: 'flac24bit', label: 'FLAC 24bit' },
]

const FILENAME_OPTIONS: Array<LX.AppSetting['download.fileName']> = [
  '歌名 - 歌手',
  '歌手 - 歌名',
  '歌名',
]

const MAX_NUM_OPTIONS = [1, 2, 3, 5]

export default memo(() => {
  const t = useI18n()
  const theme = useTheme()
  const choosePathRef = useRef<ChoosePathType>(null)

  const savePath = useSettingValue('download.savePath')
  const quality = useSettingValue('download.quality')
  const fileName = useSettingValue('download.fileName')
  const maxDownloadNum = useSettingValue('download.maxDownloadNum')
  const isWriteTags = useSettingValue('download.isWriteTags')
  const isEmbedPic = useSettingValue('download.isEmbedPic')
  const isEmbedLyric = useSettingValue('download.isEmbedLyric')
  const isDownloadLrc = useSettingValue('download.isDownloadLrc')

  const handleChoosePath = () => {
    choosePathRef.current?.show({
      title: t('setting_download_select_path'),
      dirOnly: true,
    })
  }

  const handlePathConfirm = (path: string) => {
    updateSetting({ 'download.savePath': path })
  }

  const handleResetPath = () => {
    updateSetting({ 'download.savePath': '' })
  }

  return (
    <Section title={t('setting_download')}>
      <SubTitle title={t('setting_download_save_path')}>
        <Text size={12} color={theme['c-font-label']} style={styles.pathText}>
          {savePath || getDefaultSavePath()}
        </Text>
        <View style={styles.btnRow}>
          <Button onPress={handleChoosePath}>{t('setting_download_select_path')}</Button>
          {savePath ? <Button onPress={handleResetPath}>{t('setting_download_reset_path')}</Button> : null}
        </View>
      </SubTitle>

      <SubTitle title={t('setting_download_quality')}>
        <View style={styles.list}>
          {QUALITY_OPTIONS.map(opt => (
            <CheckBox
              key={opt.id}
              marginRight={8}
              check={quality === opt.id}
              label={opt.labelKey ? t(opt.labelKey) : (opt.label ?? opt.id)}
              onChange={() => { updateSetting({ 'download.quality': opt.id }) }}
              need
            />
          ))}
        </View>
      </SubTitle>

      <SubTitle title={t('setting_download_file_name')}>
        <View style={styles.list}>
          {FILENAME_OPTIONS.map(opt => (
            <CheckBox
              key={opt}
              marginRight={8}
              check={fileName === opt}
              label={opt}
              onChange={() => { updateSetting({ 'download.fileName': opt }) }}
              need
            />
          ))}
        </View>
      </SubTitle>

      <SubTitle title={t('setting_download_max_num')}>
        <View style={styles.list}>
          {MAX_NUM_OPTIONS.map(num => (
            <CheckBox
              key={num}
              marginRight={8}
              check={maxDownloadNum === num}
              label={String(num)}
              onChange={() => { updateSetting({ 'download.maxDownloadNum': num }) }}
              need
            />
          ))}
        </View>
      </SubTitle>

      <View style={styles.checkItem}>
        <CheckBoxItem
          check={isWriteTags}
          onChange={val => { updateSetting({ 'download.isWriteTags': val }) }}
          label={t('setting_download_write_tags')}
        />
      </View>
      <View style={styles.checkItem}>
        <CheckBoxItem
          check={isEmbedPic}
          onChange={val => { updateSetting({ 'download.isEmbedPic': val }) }}
          label={t('setting_download_embed_pic')}
        />
      </View>
      <View style={styles.checkItem}>
        <CheckBoxItem
          check={isEmbedLyric}
          onChange={val => { updateSetting({ 'download.isEmbedLyric': val }) }}
          label={t('setting_download_embed_lyric')}
        />
      </View>
      <View style={styles.checkItem}>
        <CheckBoxItem
          check={isDownloadLrc}
          onChange={val => { updateSetting({ 'download.isDownloadLrc': val }) }}
          label={t('setting_download_lrc_file')}
        />
      </View>

      <ChoosePath ref={choosePathRef} onConfirm={handlePathConfirm} />
    </Section>
  )
})

const styles = StyleSheet.create({
  list: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  pathText: {
    marginBottom: 8,
  },
  btnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  checkItem: {
    marginTop: 5,
    marginBottom: 15,
  },
})
