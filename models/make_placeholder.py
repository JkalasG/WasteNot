# Builds a tiny ONNX model with the same contract as a real freshness classifier:
# image [1,3,224,224] (normalised NCHW) -> scores [1,3] (FRESH, AGING, SPOILED), softmax.
# It does not classify food: the score only follows the brightness of the picture.
import numpy as np, onnx
from onnx import helper, TensorProto, numpy_helper

third = 1.0 / 3.0
w = np.array([[2 * third, 0, -2 * third]] * 3, dtype=np.float32)  # brighter = fresher
b = np.array([0, 0.3, 0], dtype=np.float32)

nodes = [
    helper.make_node("ReduceMean", ["image"], ["mean"], axes=[2, 3], keepdims=0),
    helper.make_node("Gemm", ["mean", "W", "b"], ["logits"]),
    helper.make_node("Softmax", ["logits"], ["scores"], axis=1),
]
graph = helper.make_graph(
    nodes, "freshness_placeholder",
    [helper.make_tensor_value_info("image", TensorProto.FLOAT, [1, 3, 224, 224])],
    [helper.make_tensor_value_info("scores", TensorProto.FLOAT, [1, 3])],
    [numpy_helper.from_array(w, "W"), numpy_helper.from_array(b, "b")],
)
model = helper.make_model(graph, opset_imports=[helper.make_opsetid("", 13)], ir_version=8)
onnx.checker.check_model(model)
onnx.save(model, "models/freshness.onnx")
print("ok")
