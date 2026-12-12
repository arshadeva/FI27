plugins {
    id("com.android.application")
}

val runNumber = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
val ksPath: String? = System.getenv("FI27_KEYSTORE")

android {
    namespace = "com.oscarmandala.fi27"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.oscarmandala.fi27"
        minSdk = 24
        targetSdk = 36
        versionCode = runNumber
        versionName = "1.0.$runNumber"
    }

    signingConfigs {
        create("release") {
            if (ksPath != null) {
                storeFile = file(ksPath)
                storePassword = System.getenv("FI27_KS_PASS")
                keyAlias = System.getenv("FI27_KEY_ALIAS")
                keyPassword = System.getenv("FI27_KEY_PASS")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = if (ksPath != null) signingConfigs.getByName("release") else signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    androidResources {
        noCompress += listOf("js", "html", "css")
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
}
