import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Appbar, Text } from 'react-native-paper';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { deleteAttachmentById } from '../database/wholesalerRecordsRepo';
import { resolveAttachmentUri } from '../services/imageStorage';
import { shareFilesAndText } from '../services/shareService';
import { useAppContext } from '../context/AppContext';
import { RootStackParamList } from '../types/models';
import { formatDateTime } from '../utils/formatters';
import { ConfirmDialog } from '../components/ConfirmDialog';

export function ImageViewerScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route =
    useRoute<RouteProp<RootStackParamList, 'ImageViewer'>>();
  const { attachmentId, filePath, fileName, caption, createdAt, wholesalerName } =
    route.params;

  const { bumpDataVersion, showToast } = useAppContext();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const imageUri = resolveAttachmentUri(filePath);

  const handleShare = async () => {
    try {
      await shareFilesAndText({
        title: wholesalerName ? `Receipt - ${wholesalerName}` : 'Receipt Image',
        message: [
          wholesalerName ? `Wholesaler: ${wholesalerName}` : null,
          createdAt ? `Date: ${formatDateTime(createdAt)}` : null,
          caption ? `Note: ${caption}` : null,
        ]
          .filter(Boolean)
          .join('\n'),
        rawFilePaths: [
          {
            path: imageUri.replace(/^file:\/\//, ''),
            fileName,
            mimeType: 'image/*',
          },
        ],
        mimeType: 'image/*',
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to share image.',
        true,
      );
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteAttachmentById(attachmentId);
      setConfirmDelete(false);
      bumpDataVersion();
      showToast('Receipt image deleted.');
      navigation.goBack();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete image.',
        true,
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <View style={styles.root}>
      <Appbar.Header style={styles.appbar}>
        <Appbar.BackAction
          color="#FFFFFF"
          onPress={() => navigation.goBack()}
        />
        <Appbar.Content
          title={wholesalerName || 'Receipt Preview'}
          subtitle={createdAt ? formatDateTime(createdAt) : fileName}
          titleStyle={styles.headerTitle}
          subtitleStyle={styles.headerSub}
        />
        <Appbar.Action
          icon="share-variant"
          color="#FFFFFF"
          onPress={handleShare}
        />
        <Appbar.Action
          icon="delete-outline"
          color="#FCA5A5"
          onPress={() => setConfirmDelete(true)}
        />
      </Appbar.Header>

      <View style={styles.imageWrap}>
        <Image
          source={{ uri: imageUri }}
          style={styles.fullImage}
          resizeMode="contain"
        />
      </View>

      {caption ? (
        <View style={styles.captionBar}>
          <Text style={styles.captionText}>{caption}</Text>
        </View>
      ) : null}

      <ConfirmDialog
        visible={confirmDelete}
        title="Delete Receipt Image"
        message="Are you sure you want to permanently delete this receipt photo?"
        loading={deleting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={handleDelete}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  appbar: {
    backgroundColor: 'rgba(15, 23, 42, 0.92)',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  headerSub: {
    color: '#CBD5E1',
    fontSize: 12,
  },
  imageWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullImage: {
    width: '100%',
    height: '100%',
  },
  captionBar: {
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  captionText: {
    color: '#F8FAFC',
    fontSize: 14,
    textAlign: 'center',
  },
});
