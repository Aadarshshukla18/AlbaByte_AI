import React from "react";
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TouchableWithoutFeedback,
  Alert,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import { Camera, Image as ImageIcon, FileText, X } from "lucide-react-native";
import { COREX_DARK } from "../theme/colors";

export type PickedAttachment = {
  name: string;
  uri: string;
  mimeType?: string;
  size?: number;
};

type Props = {
  visible: boolean;
  onClose: () => void;
  onSelectAttachment: (attachment: PickedAttachment) => void;
};

export default function AttachmentModal({
  visible,
  onClose,
  onSelectAttachment,
}: Props) {
  const handleCamera = async () => {
    onClose();
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission Denied",
          "Camera access is required to take photos."
        );
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        onSelectAttachment({
          name: asset.fileName || `photo_${Date.now()}.jpg`,
          uri: asset.uri,
          mimeType: asset.mimeType || "image/jpeg",
          size: asset.fileSize,
        });
      }
    } catch (e: any) {
      Alert.alert("Camera Error", e?.message || "Could not launch camera.");
    }
  };

  const handlePhotos = async () => {
    onClose();
    try {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission Denied",
          "Photo library access is required to select photos."
        );
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        onSelectAttachment({
          name: asset.fileName || `photo_${Date.now()}.jpg`,
          uri: asset.uri,
          mimeType: asset.mimeType || "image/jpeg",
          size: asset.fileSize,
        });
      }
    } catch (e: any) {
      Alert.alert("Gallery Error", e?.message || "Could not open photo gallery.");
    }
  };

  const handleFiles = async () => {
    onClose();
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          "application/pdf",
          "application/msword",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "application/vnd.ms-excel",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "application/vnd.ms-powerpoint",
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
          "text/plain",
          "*/*",
        ],
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        onSelectAttachment({
          name: asset.name || `file_${Date.now()}`,
          uri: asset.uri,
          mimeType: asset.mimeType || "application/octet-stream",
          size: asset.size,
        });
      }
    } catch (e: any) {
      Alert.alert("File Error", e?.message || "Could not pick document.");
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop}>
          <TouchableWithoutFeedback>
            <View style={styles.card}>
              <View style={styles.header}>
                <Text style={styles.title}>Add Attachment</Text>
                <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                  <X size={18} color={COREX_DARK.textSecondary} />
                </TouchableOpacity>
              </View>

              <View style={styles.optionsGrid}>
                <TouchableOpacity
                  onPress={handleCamera}
                  style={styles.optionBtn}
                >
                  <View style={[styles.iconWrap, { backgroundColor: "rgba(139, 92, 246, 0.16)" }]}>
                    <Camera size={22} color="#a78bfa" />
                  </View>
                  <Text style={styles.optionText}>Camera</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handlePhotos}
                  style={styles.optionBtn}
                >
                  <View style={[styles.iconWrap, { backgroundColor: "rgba(6, 182, 212, 0.16)" }]}>
                    <ImageIcon size={22} color="#67e8f9" />
                  </View>
                  <Text style={styles.optionText}>Photos</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleFiles}
                  style={styles.optionBtn}
                >
                  <View style={[styles.iconWrap, { backgroundColor: "rgba(16, 185, 129, 0.16)" }]}>
                    <FileText size={22} color="#34d399" />
                  </View>
                  <Text style={styles.optionText}>Files</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.65)",
    justifyContent: "flex-end",
    paddingBottom: 24,
    paddingHorizontal: 16,
  },
  card: {
    backgroundColor: COREX_DARK.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COREX_DARK.border,
    padding: 18,
    gap: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontSize: 15,
    fontWeight: "700",
    color: COREX_DARK.text,
  },
  closeBtn: {
    padding: 4,
  },
  optionsGrid: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: 6,
  },
  optionBtn: {
    alignItems: "center",
    gap: 8,
    width: 80,
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  optionText: {
    fontSize: 13,
    fontWeight: "600",
    color: COREX_DARK.textSecondary,
  },
});
