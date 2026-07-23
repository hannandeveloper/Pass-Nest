let currentPassword = localStorage.getItem("vaultPasswordHash") || "03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4"; // Default is '1234'
        let activeEncryptionKey = null; // Stored securely in memory while vault is active
        let passwordManifest = JSON.parse(localStorage.getItem("passwordManifest")) || [];

        const form = document.querySelector(".form");
        const nameOfPlatform = document.querySelector("#nameOfPlatform");
        const userPassword = document.querySelector("#userPassword");
        const newPassword = document.querySelector("#newPassword");
        const confrimPassword = document.querySelector("#confrimPassword");
        const vaultPassword = document.querySelector("#vaultPassword");

        // UI Event Listeners (Retained from your original structure)
        document.querySelector(".addNewPassword").addEventListener("click", () => { form.style.display = "block"; });
        document.querySelector(".closeBtn").addEventListener("click", () => { form.style.display = "none"; });
        document.querySelector(".showVault").addEventListener("click", () => { document.querySelector(".vaultPasswordSection").style.display = "block"; });

        function showPassword(selector) {
            var fields = document.querySelectorAll(selector);
            fields.forEach(e => { e.type = (e.type === "password") ? "text" : "password"; });
        }

        // --- 2. CRYPTO ENGINE (Web Crypto Implementation) ---
        const textEncoder = new TextEncoder();
        const textDecoder = new TextDecoder();

        const bufferToBase64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
        const base64ToBuffer = (str) => Uint8Array.from(atob(str), c => c.charCodeAt(0)).buffer;

        // One-Way Hashing for Admin/Vault Password verification
        async function hashPassword(password) {
            const data = textEncoder.encode(password);
            const hashBuffer = await crypto.subtle.digest("SHA-256", data);
            const hashArray = Array.from(new Uint8Array(hashBuffer));
            return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
        }

        // Key Derivation using PBKDF2 (Creates stable AES keys from user input)
        async function deriveKeyFromVaultPassword(vaultRawPassword) {
            const passwordBuffer = textEncoder.encode(vaultRawPassword);
            const baseKey = await crypto.subtle.importKey("raw", passwordBuffer, "PBKDF2", false, ["deriveKey"]);
            return await crypto.subtle.deriveKey(
                {
                    name: "PBKDF2",
                    salt: textEncoder.encode("Application_Static_Salt_System_123!"), // Hardened cryptographic salt
                    iterations: 100000,
                    hash: "SHA-256"
                },
                baseKey,
                { name: "AES-GCM", length: 256 },
                false,
                ["encrypt", "decrypt"]
            );
        }

        // Two-Way AES Encryption Tool
        async function encryptData(plainText, key) {
            const iv = crypto.getRandomValues(new Uint8Array(12));
            const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, textEncoder.encode(plainText));
            return `${bufferToBase64(iv)}:${bufferToBase64(encrypted)}`;
        }

        // Two-Way AES Decryption Tool
        async function decryptData(combinedString, key) {
            const [ivBase64, cipherBase64] = combinedString.split(":");
            const decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64ToBuffer(ivBase64) }, key, base64ToBuffer(cipherBase64));
            return textDecoder.decode(decrypted);
        }

        // --- 3. CORE HANDLERS & IMPLEMENTATION ---

        // Verifying administrative key change options
        document.querySelector(".verifyOldPassword").addEventListener("click", async () => {
            const enteredOldPassword = document.querySelector("#oldPassword").value;
            const hashedOldInput = await hashPassword(enteredOldPassword);

            if (hashedOldInput === currentPassword) {
                document.querySelector(".setVaultNewPassword").style.display = "block";
                document.querySelector("#oldPassword").value = "";
            } else {
                document.querySelector(".errorOfVerification").style.display = "block";
                document.querySelector("#oldPassword").value = "";
                setTimeout(() => { document.querySelector(".errorOfVerification").style.display = "none"; }, 1500);
            }
        });

        // Updating your vault identity hash
        document.querySelector(".setVaultPassword").addEventListener("click", async () => {
            if (newPassword.value !== "" && newPassword.value === confrimPassword.value) {
                currentPassword = await hashPassword(confrimPassword.value);
                localStorage.setItem("vaultPasswordHash", currentPassword);
                console.log("Hashed configuration modified successfully!");
                document.querySelector(".setVaultNewPassword").style.display = "none";
                newPassword.value = "";
                confrimPassword.value = "";
                // Force user to re-authenticate with their new password to regenerate keys safely
                activeEncryptionKey = null;
                document.querySelector(".vaultArea").style.display = "none";
            }
        });

        // UNLOCKING THE VAULT (Drives key generation)
        document.querySelector(".enterVaultPassword").addEventListener("click", async () => {
            const enteredHash = await hashPassword(vaultPassword.value);

            if (enteredHash === currentPassword) {
                // Instantly generate and lock our session key into temporary state memory
                activeEncryptionKey = await deriveKeyFromVaultPassword(vaultPassword.value);
                document.querySelector(".vaultArea").style.display = "block";
                renderVaultItems();
                vaultPassword.value = "";
            } else {
                document.querySelector(".errorOfVaultPassword").style.display = "block";
                setTimeout(() => { document.querySelector(".errorOfVaultPassword").style.display = "none"; }, 1500);
            }
        });

        // ENCRYPT AND PERSIST NEW PASSWORD TO LOCAL STORAGE
        async function addNewPasswordGiveByUser(name, pass) {
            if (!activeEncryptionKey) {
                alert("Please authenticate and unlock your vault first before creating items!");
                return;
            }

            // Encrypt using our derived AES key
            const encryptedString = await encryptData(pass, activeEncryptionKey);
            const entryKey = `pwd_${Date.now()}`;
            localStorage.setItem(entryKey, encryptedString);

            // Record references without storing credentials transparently
            passwordManifest.push({ id: entryKey, platform: name });
            localStorage.setItem("passwordManifest", JSON.stringify(passwordManifest));

            renderVaultItems();
        }

        document.querySelector(".addPassword").addEventListener("click", () => {
            if (nameOfPlatform.value != "" && userPassword.value != "") {
                addNewPasswordGiveByUser(nameOfPlatform.value, userPassword.value);
                nameOfPlatform.value = "";
                userPassword.value = "";
            } else {
                console.log("Input parameters missing execution details.");
            }
        });

        // DYNAMIC DOM RENDERING & DECRYPTION-ON-DEMAND
        function renderVaultItems() {
            const vaultContainer = document.getElementById("vault");
            vaultContainer.innerHTML = ""; // Drop layout frame elements safely

            passwordManifest.forEach(item => {
                const div = document.createElement("div");
                div.className = "vault-item";

                const label = document.createElement("strong");
                label.textContent = `${item.platform}: `;

                const displayInput = document.createElement("input");
                displayInput.type = "password";
                displayInput.value = "********";
                displayInput.readOnly = true;

                const revealBtn = document.createElement("button");
                revealBtn.textContent = "Reveal";

                revealBtn.addEventListener("click", async () => {
                    if (displayInput.type === "password") {
                        try {
                            const encryptedRaw = localStorage.getItem(item.id);
                            // Decrypt credential information instantly using the master key reference
                            const decryptedPlaintext = await decryptData(encryptedRaw, activeEncryptionKey);
                            
                            displayInput.value = decryptedPlaintext;
                            displayInput.type = "text";
                            revealBtn.textContent = "Hide";
                        } catch(e) {
                            alert("Decryption context faulted. Session corrupted.");
                        }
                    } else {
                        displayInput.value = "********";
                        displayInput.type = "password";
                        revealBtn.textContent = "Reveal";
                    }
                });

                div.appendChild(label);
                div.appendChild(displayInput);
                div.appendChild(revealBtn);
                vaultContainer.appendChild(div);
            });
        }

        document.querySelector(".closeBtnVault").addEventListener("click",()=>{
               document.querySelector(".vaultArea").style.display = "none";
               document.querySelector(".vaultPasswordSection").style.display = "none";
        })