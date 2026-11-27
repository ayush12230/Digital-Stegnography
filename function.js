
function encode() {
    const file = document.getElementById("imageInput").files[0];
    const message = document.getElementById("message").value;
    const status = document.getElementById("status");
    const download = document.getElementById("download");

    download.hidden = true;

    if (!file || !message) {
        status.textContent = "Select an image and enter a message.";
        return;
    }

    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = function() {
        const canvas = document.getElementById("canvas");
        const ctx = canvas.getContext("2d");

        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);

        const data = ctx.getImageData(
            0, 0, canvas.width, canvas.height
        );

        const bytes = new TextEncoder().encode(message);
        const payload = new Uint8Array(4 + bytes.length);

        new DataView(payload.buffer).setUint32(0, bytes.length);
        payload.set(bytes, 4);

        const binary = Array.from(payload)
            .map(b => b.toString(2).padStart(8, "0"))
            .join("");

        if (binary.length > canvas.width * canvas.height * 3) {
            status.textContent = "Message is too large for this image.";
            URL.revokeObjectURL(url);
            return;
        }

        let bit = 0;

        for (let i = 0; i < data.data.length && bit < binary.length; i += 4) {
            for (let j = 0; j < 3 && bit < binary.length; j++) {
                data.data[i + j] =
                    (data.data[i + j] & 254) | Number(binary[bit]);
                bit++;
            }
        }

        ctx.putImageData(data, 0, 0);

        canvas.toBlob(blob => {
            if (!blob) {
                status.textContent = "Unable to create image.";
                return;
            }

            download.href = URL.createObjectURL(blob);
            download.download = "hidden-message.png";
            download.textContent = "Download Encoded Image";
            download.hidden = false;
            status.textContent = "Message hidden successfully!";
        }, "image/png");

        URL.revokeObjectURL(url);
    };

    img.onerror = function() {
        status.textContent = "Unable to load image.";
        URL.revokeObjectURL(url);
    };

    img.src = url;
}

function decode() {
    const file = document.getElementById("decodeInput").files[0];
    const result = document.getElementById("result");

    if (!file) {
        result.textContent = "Please select an encoded image.";
        return;
    }

    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = function() {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");

        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);

        const data = ctx.getImageData(
            0, 0, canvas.width, canvas.height
        ).data;

        const capacity = canvas.width * canvas.height * 3;

        function readBits(start, count) {
            let bits = "";

            for (let i = start; i < start + count; i++) {
                const pixel = Math.floor(i / 3);
                const channel = i % 3;
                bits += (data[pixel * 4 + channel] & 1);
            }

            return bits;
        }

        try {
            if (capacity < 32) throw new Error();

            const length = parseInt(readBits(0, 32), 2);

            if (!Number.isSafeInteger(length) ||
                length > Math.floor((capacity - 32) / 8)) {
                throw new Error();
            }

            const bits = readBits(32, length * 8);
            const bytes = new Uint8Array(length);

            for (let i = 0; i < length; i++) {
                bytes[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
            }

            result.textContent = new TextDecoder(
                "utf-8", { fatal: true }
            ).decode(bytes);

        } catch {
            result.textContent = "No valid hidden message found.";
        }

        URL.revokeObjectURL(url);
    };

    img.onerror = function() {
        result.textContent = "Unable to read this image.";
        URL.revokeObjectURL(url);
    };

    img.src = url;
}
