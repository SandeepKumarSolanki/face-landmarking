import React, { useEffect, useRef, useState } from 'react';
const electron = window.electronAPI;


import { FaceLandmarker, FilesetResolver, DrawingUtils } from "@mediapipe/tasks-vision";
import {
    ActionButton,
    Heading,
    Button,
    Flex,
    View,
    Picker,
    Item,
    Divider,
    Text
} from "@adobe/react-spectrum";

const Modal = ({ id, img, onClose }) => {
    const imageRef = useRef(null);
    const canvasRef = useRef(null);
    const containerRef = useRef(null);

    const [zoom, setZoom] = useState(1);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const isPanning = useRef(false);
    const panStart = useRef({ x: 0, y: 0 });
    const [landmarks, setLandmarks] = useState([]);

    const [renderMode, setRenderMode] = useState("dots");
    const [allRender, setAllRender] = useState("single");
    const [selectedDots, setSelectedDots] = useState([]);
    const [polygons, setPolygons] = useState([]);
    const [polygonColors, setPolygonColors] = useState([]);
    const [isCreatingPolygon, setIsCreatingPolygon] = useState(false)
    const [editingIndex, setEditingIndex] = useState(null);


    useEffect(() => {
        let faceLandmarker;

        const initFaceLandmarker = async () => {
            const vision = await FilesetResolver.forVisionTasks(
                "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
            );

            faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
                baseOptions: {
                    modelAssetPath:
                        "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task",
                    delegate: "GPU",
                },
                runningMode: "IMAGE",
                numFaces: 1,
            });

            detectFace(faceLandmarker);
        };

        const detectFace = async (landmarker) => {
            const imgEl = imageRef.current;
            if (!imgEl) return;

            const results = await landmarker.detect(imgEl);
            const detected = results.faceLandmarks?.[0];
            if (detected) {
                setLandmarks(detected);
                draw(detected, selectedDots, polygons);
            }
        };

        initFaceLandmarker();

        return () => {
            faceLandmarker?.close();
        };
    }, [img]);

    useEffect(() => {
        if (landmarks.length) draw(landmarks, selectedDots, polygons);
    }, [zoom, offset, landmarks, renderMode, allRender, selectedDots, polygons]);

    const getRandomColor = () => {
        const colors = ["#FF6B6B", "#4ECDC4", "#FFD93D", "#6C63FF", "#00C853", "#FF8A65", "#26C6DA"];
        return colors[Math.floor(Math.random() * colors.length)];
    };

    const draw = (lm, selDots, polys) => {
        const imgEl = imageRef.current;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (!ctx || !imgEl) return;

        const imgW = imgEl.naturalWidth;
        const imgH = imgEl.naturalHeight;

        canvas.width = imgW;
        canvas.height = imgH;

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, imgW, imgH);

        ctx.save();
        ctx.translate(offset.x, offset.y);
        ctx.scale(zoom, zoom);

        ctx.drawImage(imgEl, 0, 0, imgW, imgH);

        const drawingUtils = new DrawingUtils(ctx);

        const wantLines = renderMode.includes("line") || allRender === "all";
        const wantDots = renderMode.includes("dots") || renderMode.includes("points") || allRender === "all";
        const wantNums = renderMode.includes("number") || allRender === "all";

        if (wantLines) {
            drawingUtils.drawConnectors(lm, FaceLandmarker.FACE_LANDMARKS_TESSELATION, {
                color: "#888888",
                lineWidth: Math.max(0.5, imgW / 2000) / zoom
            });
            drawingUtils.drawConnectors(lm, FaceLandmarker.FACE_LANDMARKS_FACE_OVAL, {
                color: "#ffffff",
                lineWidth: Math.max(1, imgW / 1500) / zoom
            });
            drawingUtils.drawConnectors(lm, FaceLandmarker.FACE_LANDMARKS_LEFT_EYE, {
                color: "#00ff00",
                lineWidth: Math.max(1.5, imgW / 2000) / zoom
            });
            drawingUtils.drawConnectors(lm, FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE, {
                color: "#0000ff",
                lineWidth: Math.max(1.5, imgW / 2000) / zoom
            });
        }

        const baseFontSize = Math.max(16, imgW / 200);
        const baseDotSize = Math.max(2, imgW / 400);

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `${baseFontSize / zoom}px Arial`;

        lm.forEach((pt, idx) => {
            const x = pt.x * imgW;
            const y = pt.y * imgH;
            const isSelected = selDots.includes(idx);

            if (wantDots) {
                ctx.beginPath();
                ctx.arc(x, y, baseDotSize / zoom, 0, 2 * Math.PI);
                ctx.fillStyle = isSelected ? "red" : "white";
                ctx.fill();
                ctx.lineWidth = 2 / zoom;
                ctx.strokeStyle = "black";
                ctx.stroke();
            }

            if (wantNums) {
                ctx.lineWidth = Math.max(0.5, baseFontSize / 20) / zoom;
                ctx.strokeStyle = "black";
                ctx.strokeText(String(idx), x, y - (baseFontSize * 0.7) / zoom);
                ctx.fillStyle = isSelected ? "red" : "white";
                ctx.fillText(String(idx), x, y - (baseFontSize * 0.7) / zoom);
            }
        });

        // finished polygons
        polys.forEach((poly, i) => {
            if (poly.length >= 2) {
                ctx.beginPath();
                poly.forEach((index, j) => {
                    const x = lm[index].x * imgW;
                    const y = lm[index].y * imgH;
                    if (j === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                });
                ctx.closePath();
                ctx.strokeStyle = polygonColors[i] || "red";
                ctx.lineWidth = 2 / zoom;
                ctx.stroke();
            }
        });

        // current open polygon
        if (selDots.length >= 2) {
            ctx.beginPath();
            selDots.forEach((index, i) => {
                const x = lm[index].x * imgW;
                const y = lm[index].y * imgH;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            });
            ctx.strokeStyle = "#F44336";
            ctx.lineWidth = 2 / zoom;
            ctx.stroke();
        }

        ctx.restore();
    };

    // Dot selection (left click)
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const handleClick = (e) => {
            if (!landmarks.length) return;
            if (!isCreatingPolygon) return; // gate by Create Polygon
            e.preventDefault();

            const rect = canvas.getBoundingClientRect();
            const x = (e.clientX - rect.left - offset.x) / zoom;
            const y = (e.clientY - rect.top - offset.y) / zoom;

            const imgW = imageRef.current.naturalWidth;
            const imgH = imageRef.current.naturalHeight;
            const baseDotSize = Math.max(4, imgW / 400);

            let closed = false;

            landmarks.forEach((p, index) => {
                const px = p.x * imgW;
                const py = p.y * imgH;
                const dx = px - x;
                const dy = py - y;
                if (Math.sqrt(dx * dx + dy * dy) < baseDotSize * 2) {
                    setSelectedDots((prev) => {
                        // closing by clicking the first point again
                        if (prev.length > 2 && prev[0] === index) {
                            closed = true;
                            const newPoly = [...prev];
                            if (editingIndex !== null) {
                                // replace existing polygon
                                const nextPolys = [...polygons];
                                const nextColors = [...polygonColors];
                                nextPolys[editingIndex] = newPoly;
                                // keep the color for the edited polygon
                                setPolygons(nextPolys);
                                setPolygonColors(nextColors);
                                setEditingIndex(null);   // ✅ exit edit mode
                            } else {
                                setPolygons([...polygons, newPoly]);
                                setPolygonColors([...polygonColors, getRandomColor()]);
                            }
                            setIsCreatingPolygon(false);
                            return [];
                        }

                        if (prev.includes(index)) return prev;
                        return [...prev, index];
                    });
                }
            });

            if (closed) return;
        };

        const handleRightClick = (e) => {
            if (!isCreatingPolygon) return;
            e.preventDefault();
            setSelectedDots((prev) => {
                const next = [...prev];
                next.pop();
                return next;
            });
        };

        canvas.addEventListener("click", handleClick);
        canvas.addEventListener("contextmenu", handleRightClick);

        return () => {
            canvas.removeEventListener("click", handleClick);
            canvas.removeEventListener("contextmenu", handleRightClick);
        };
    }, [landmarks, offset, zoom, isCreatingPolygon, polygons, polygonColors, editingIndex]);

    // Create polygon
    const handleCreatePolygon = () => {
        if (selectedDots.length >= 3) {
            setPolygons([...polygons, selectedDots]);
            setPolygonColors([...polygonColors, getRandomColor()]);
            setSelectedDots([]);
        }
        setIsCreatingPolygon(true);
    };

    const handleCopyAllPolygons = async () => {
        try {
            if (polygons.length === 0) {
                alert("No polygons to copy!");
                return;
            }
            const json = JSON.stringify(polygons);
            electron.clipboardWriteText(json);
            // alert("Copied polygons to clipboard: " + json);
            // const pasted = await electron.clipboardReadText();
            // try {
            //     const parsed = JSON.parse(pasted);
            //     alert("Pasted polygons: " + JSON.stringify(parsed));
            // } catch {
            //     console.log("Clipboard did not contain valid polygons.");
            // }
        } catch (err) {
            console.error("Clipboard error:", err);
            alert("Failed to access clipboard via Electron.");
        }
    };

    const handleCopyPolygon = (poly) => {
        try {
            const json = JSON.stringify(poly);
            electron.clipboardWriteText(json);
            alert("Copied polygon: " + json);
        } catch (err) {
            console.error("Clipboard error:", err);
            alert("Failed to copy polygon.");
        }
    };

    // const handlePasteArray = async () => {
    //     try {
    //         const text = await electron.clipboardReadText();
    //         const parsed = JSON.parse(text);
    //         alert("Pasted: " + JSON.stringify(parsed));
    //     } catch (err) {
    //         alert("Clipboard does not contain valid JSON");
    //     }
    // };

    const handleShowArray = () => {
        const arr = selectedDots.length ? selectedDots : polygons[polygons.length - 1] || [];
        alert("Selected Array: " + JSON.stringify(arr));
    };

    const handleRemovePolygon = () => {
        setPolygons((prev) => {
            const newArr = [...prev];
            newArr.pop();
            return newArr;
        });
        setPolygonColors((prev) => {
            const newArr = [...prev];
            newArr.pop();
            return newArr;
        });
    };





    // Zoom + Pan (unchanged)
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const handleWheel = (e) => {
            e.preventDefault();
            const rect = canvasRef.current.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;
            const zoomFactor = 1.1;
            const newZoom = e.deltaY < 0 ? zoom * zoomFactor : zoom / zoomFactor;
            const clamped = Math.min(Math.max(newZoom, 0.5), 8000);
            const worldX = (mouseX - offset.x) / zoom;
            const worldY = (mouseY - offset.y) / zoom;
            setOffset({
                x: mouseX - worldX * clamped,
                y: mouseY - worldY * clamped
            });
            setZoom(clamped);
        };

        const handleMouseDown = (e) => {
            isPanning.current = true;
            panStart.current = { x: e.clientX - offset.x, y: e.clientY - offset.y };
        };
        const handleMouseMove = (e) => {
            if (!isPanning.current) return;
            setOffset({ x: e.clientX - panStart.current.x, y: e.clientY - panStart.current.y });
        };
        const handleMouseUp = () => (isPanning.current = false);

        container.addEventListener("wheel", handleWheel, { passive: false });
        container.addEventListener("mousedown", handleMouseDown);
        window.addEventListener("mousemove", handleMouseMove);
        window.addEventListener("mouseup", handleMouseUp);

        return () => {
            container.removeEventListener("wheel", handleWheel);
            container.removeEventListener("mousedown", handleMouseDown);
            window.removeEventListener("mousemove", handleMouseMove);
            window.removeEventListener("mouseup", handleMouseUp);
        };
    }, [zoom, offset]);

    const handleDownload = () => {
        const imgEl = imageRef.current;
        const targetWidth = 3000;
        const scaleFactor = targetWidth / imgEl.naturalWidth;
        const exportCanvas = document.createElement("canvas");
        exportCanvas.width = targetWidth;
        exportCanvas.height = imgEl.naturalHeight * scaleFactor;
        const ctx = exportCanvas.getContext("2d");

        ctx.drawImage(imgEl, 0, 0, exportCanvas.width, exportCanvas.height);

        const drawingUtils = new DrawingUtils(ctx);
        const imgW = exportCanvas.width,
            imgH = exportCanvas.height;

        if (renderMode.includes("line") || allRender === "all") {
            drawingUtils.drawConnectors(
                landmarks,
                FaceLandmarker.FACE_LANDMARKS_TESSELATION,
                { color: "#888", lineWidth: Math.max(0.5, imgW / 2000) }
            );
        }

        if (renderMode.includes("dots") || allRender === "all") {
            landmarks.forEach((p) => {
                const x = p.x * imgW,
                    y = p.y * imgH;
                ctx.beginPath();
                ctx.arc(x, y, 2, 0, 2 * Math.PI);
                ctx.fill();
            });
        }

        if (renderMode.includes("number") || allRender === "all") {
            ctx.font = "12px Arial";
            ctx.fillStyle = "black";
            landmarks.forEach((p, i) => {
                ctx.fillText(i, p.x * imgW, p.y * imgH);
            });
        }

        // draw polygons too
        polygons.forEach((poly, idx) => {
            ctx.beginPath();
            poly.forEach((index, i) => {
                const px = landmarks[index].x * imgW;
                const py = landmarks[index].y * imgH;
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
            });
            ctx.closePath();
            ctx.strokeStyle = polygonColors[idx];
            ctx.lineWidth = 2;
            ctx.stroke();
        });

        const link = document.createElement("a");
        link.download = `face-landmarks-${id}.png`;
        link.href = exportCanvas.toDataURL("image/png");
        link.click();
    };


    return (
        <View
            position="fixed"
            inset={0}
            backgroundColor="rgba(0,0,0,0.6)"
            zIndex={50}
            alignItems="center"
            justifyContent="center"
            UNSAFE_style={{ backdropFilter: "blur(4px)" }}
        >
            <View
                backgroundColor="gray-50"
                borderRadius="medium"
                padding="size-200"
                width="90%"
                height="90%"
                overflow="hidden"
            >
                <Flex justifyContent="end" gap="size-150" marginBottom="size-200">
                    <ActionButton onPress={handleDownload}>Download</ActionButton>
                    <ActionButton onPress={onClose}>X</ActionButton>
                </Flex>

                <Flex direction="row" gap="size-300" height="100%" padding="size-200">
                    {/* Left - Image */}
                    <View flex>
                        <div ref={containerRef} className="canvas-wrapper">
                            <canvas ref={canvasRef}></canvas>
                            <img ref={imageRef} src={img} alt="" className="hidden-img" />
                        </div>
                    </View>

                    {/* Right - Controls */}
                    <View
                        width="350px"
                        backgroundColor="gray-75"
                        padding="size-200"
                        borderRadius="medium"
                        overflow="auto"
                    >
                        <Heading level={4}>Render Options</Heading>
                        {/* Dropdown List */}
                        <div className="render-options">
                            <label>Render Mode: </label>
                            <select value={renderMode} onChange={(e) => setRenderMode(e.target.value)}>
                                <option value="line">Line</option>
                                <option value="dots">Dots</option>
                                <option value="number">Number</option>
                                <option value="dots-number">Dots-Number</option>
                                <option value="line-dots">Line-Dots</option>
                                <option value="number-line">Number-Line</option>
                            </select>
                            <br/>
                            <label>Show: </label>
                            <select value={allRender} onChange={(e) => setAllRender(e.target.value)}>
                                <option value="single">Single (as above)</option>
                                <option value="all">All</option>
                            </select>
                        </div>

                        <Divider size="M" marginY="size-200" />

                        <Flex direction="column" gap="size-200">
                            <Button variant="cta" onPress={handleCreatePolygon}>
                                Create Polygon
                            </Button>
                            <Button variant="secondary" onPress={handleCopyAllPolygons}>
                                Copy All Polygons
                            </Button>
                        </Flex>

                        <Divider size="M" marginY="size-200" />
                        <Heading level={5}>Polygon List</Heading>
                        <View
                            maxHeight="300px"
                            overflow="auto"
                            backgroundColor="gray-100"
                            padding="size-100"
                            borderRadius="small"
                        >
                            {polygons.map((poly, idx) => (
                                <Flex
                                    key={idx}
                                    direction="row"
                                    alignItems="center"
                                    justifyContent="between"
                                    marginBottom="size-150"
                                >
                                    <span style={{ color: polygonColors[idx] }}>
                                        Polygon {idx + 1} ({poly.length} pts)
                                    </span>
                                    <Flex gap="size-100">
                                        <ActionButton
                                            onPress={() => {
                                                setSelectedDots(polygons[idx]);   // select polygon ke dots
                                                setEditingIndex(idx);             // mark which polygon is being edited
                                                setIsCreatingPolygon(true);       // enable edit mode
                                            }}
                                        >
                                            ✏️
                                        </ActionButton>

                                        <ActionButton
                                            onPress={() => {
                                                setPolygonColors((colors) =>
                                                    colors.map((c, i) =>
                                                        i === idx ? getRandomColor() : c
                                                    )
                                                );
                                            }}
                                        >
                                            🎨
                                        </ActionButton>
                                        <ActionButton
                                            onPress={() =>
                                                alert("Array: " + JSON.stringify(poly))
                                            }
                                        >
                                            Show
                                        </ActionButton>
                                        <ActionButton onPress={() => handleCopyPolygon(poly)}>
                                            Copy
                                        </ActionButton>


                                        <ActionButton
                                            onPress={() => {
                                                setPolygons(polygons.filter((_, i) => i !== idx));
                                                setPolygonColors(
                                                    polygonColors.filter((_, i) => i !== idx)
                                                );
                                            }}
                                        >
                                            ❌
                                        </ActionButton>
                                    </Flex>
                                </Flex>
                            ))}
                        </View>
                    </View>
                </Flex>
            </View>
        </View>
    );

};

export default Modal;


