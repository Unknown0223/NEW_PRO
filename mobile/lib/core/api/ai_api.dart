import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../features/ai/ai_models.dart';
import 'api_exceptions.dart';
import 'dio_client.dart';

class AiApi {
  final Dio _dio;
  AiApi(this._dio);

  Future<AiAnswer> ask(String slug, String question) async {
    try {
      final r = await _dio.post(
        '/api/$slug/ai/ask',
        data: {'question': question},
      );
      return parseAiAnswer(r.data);
    } on DioException catch (e) {
      throw _map(e);
    }
  }

  Future<AiAnswer> confirm(String slug, String token) async {
    try {
      final r = await _dio.post(
        '/api/$slug/ai/confirm',
        data: {'token': token},
      );
      return parseAiAnswer(r.data);
    } on DioException catch (e) {
      throw _map(e);
    }
  }

  Future<List<AiExample>> examples(String slug) async {
    try {
      final r = await _dio.get('/api/$slug/ai/examples');
      return parseAiExamples(r.data);
    } on DioException catch (e) {
      throw _map(e);
    }
  }

  Future<bool> chatAllowed(String slug) async {
    try {
      final r = await _dio.get('/api/$slug/ai/capabilities');
      final data = r.data;
      if (data is Map && data['features'] is Map) {
        return data['features']['chat'] == true;
      }
      return false;
    } on DioException catch (e) {
      throw _map(e);
    }
  }

  ApiException _map(DioException e) {
    if (e.type == DioExceptionType.connectionError ||
        e.type == DioExceptionType.connectionTimeout ||
        e.type == DioExceptionType.receiveTimeout) {
      return const NetworkException();
    }
    return mapDioException(e);
  }
}

final aiApiProvider = Provider<AiApi>((ref) => AiApi(ref.read(dioProvider)));
