const passwordBox = document.querySelector(".passwordBox")
const copyBtn = document.querySelector(".copyBtn")
const generatePasswordBtn = document.querySelector(".generatePasswordBtn")


generatePasswordBtn.addEventListener("click", () => {
    function generateSecurePassword(length = 16) {
        const lowercase = "abcdefghijklmnopqrstuvwxyz";
        const uppercase = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
        const numbers = "0123456789";
        const symbols = "!@#$%^&*()_+~`|}{[]:;?><,./-=";

        const allCharacters = lowercase + uppercase + numbers + symbols;
        let password = "";

        // Create an array of unsigned 32-bit integers to hold random values
        const randomValues = new Uint32Array(length);

        // Fill the array with cryptographically secure random numbers
        window.crypto.getRandomValues(randomValues);

        for (let i = 0; i < length; i++) {
            // Use the modulo operator (%) to map the huge random number 
            // cleanly into our character pool's index range
            const randomIndex = randomValues[i] % allCharacters.length;
            password += allCharacters[randomIndex];
        }


        passwordBox.value = password
    }
    generateSecurePassword()
})


copyBtn.addEventListener("click", () => {
    navigator.clipboard.writeText(passwordBox.value)
    copyBtn.style.color = "#FCD545"
    passwordBox.value = ""
    setTimeout(() => {
        copyBtn.style.color = "black"
    }, 3000)

})