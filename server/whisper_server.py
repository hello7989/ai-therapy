import whisper
import os
from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv
from pydub import AudioSegment
import tempfile

load_dotenv()

app = Flask(__name__)
CORS(app)

model = whisper.load_model("base")

@app.route('/transcribe', methods=['POST'])
def transcribe_audio():
    if 'audio' not in request.files:
        return jsonify({'error': 'No audio file provided'}), 400
    audio_file = request.files['audio']
    with tempfile.NamedTemporaryFile(delete=False, suffix='.wav') as temp_audio:
        audio_file.save(temp_audio.name)
        temp_audio.flush()
        # Convert to wav if not already
        if not temp_audio.name.endswith('.wav'):
            sound = AudioSegment.from_file(temp_audio.name)
            temp_wav = tempfile.NamedTemporaryFile(delete=False, suffix='.wav')
            sound.export(temp_wav.name, format='wav')
            audio_path = temp_wav.name
        else:
            audio_path = temp_audio.name
        result = model.transcribe(audio_path)
        os.remove(audio_path)
    return jsonify({'text': result['text']})

if __name__ == '__main__':
    app.run(port=5001, debug=True)
