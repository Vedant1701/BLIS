"""Local CPU inference. No model hub client, network calls or executable model code."""
import hashlib
from pathlib import Path

MODEL = "sentence-transformers/all-MiniLM-L6-v2"
VERSION = "1110a243fdf4706b3f48f1d95db1a4f5529b4d41"
ASSETS = {
    "tokenizer.json": "be50c3628f2bf5bb5e3a7f17b1f74611b2561a3a27eeab05e5aa30f411572037",
    "onnx/model_quint8_avx2.onnx": "b941bf19f1f1283680f449fa6a7336bb5600bdcd5f84d10ddc5cd72218a0fd21",
}
HOME = Path(__file__).resolve().parent / ".blis-search"
FORMAT = "minilm-v1-" + hashlib.sha256((HOME.parent / "corpus" / "topics.json").read_text(encoding="utf8").encode()).hexdigest()


def verify(data, expected):
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError("File differs from the pinned revision. Review the source before replacing it.")
    return data


class Encoder:
    def __init__(self, folder):
        from tokenizers import Tokenizer
        import onnxruntime as ort
        tokenizer, model = [verify((folder / Path(name).name).read_bytes(), digest)
                            for name, digest in ASSETS.items()]
        self.tokenizer = Tokenizer.from_buffer(tokenizer)
        self.tokenizer.enable_truncation(max_length=224)
        self.tokenizer.enable_padding()
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        options.inter_op_num_threads = 1
        self.session = ort.InferenceSession(model, options, providers=["CPUExecutionProvider"])

    def encode(self, texts):
        import numpy as np
        tokens = self.tokenizer.encode_batch(texts)
        ids = np.asarray([t.ids for t in tokens], dtype=np.int64)
        mask = np.asarray([t.attention_mask for t in tokens], dtype=np.int64)
        hidden = self.session.run(None, {"input_ids": ids, "attention_mask": mask,
                                         "token_type_ids": np.zeros_like(ids)})[0]
        sums = (hidden * mask[:, :, None].astype(np.float32)).sum(axis=1)
        return sums / np.maximum(np.linalg.norm(sums, axis=1, keepdims=True), 1e-9)
