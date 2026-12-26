import '../../../core/api/mobile_api.dart';
import 'client_photo_report_flow.dart';

List<ClientPhotoReport> clientCardPhotosPendingFirst({
  required List<ClientPhotoReport> pending,
  required List<ClientPhotoReport> server,
}) {
  return photoReportsForToday(
    mergeServerAndPendingPhotoReports(server: server, pending: pending),
  );
}

bool requiredPhotoPresentToday({
  required List<ClientPhotoReport> pending,
  required List<ClientPhotoReport> server,
}) {
  return hasPhotoReportToday([...pending, ...server]);
}

bool clientPhotoStripShowsSpinner({
  required bool photosLoading,
  required bool photosEmpty,
  required bool capturing,
}) {
  if (capturing) return false;
  return photosLoading && photosEmpty;
}
